import fetch from "node-fetch";
import { prisma } from "../config/db.js";
import { getPackageByCode } from "../config/serviceCatalog.js";

import { getFreePitch } from "../services/pitchGateway.js";
import { toCompanyData } from "../services/brasilApiService.js";

import { isValidCnpj, onlyDigits } from "../utils/brDocs.js";
import {
  countActiveLeads,
  MAX_ACTIVE_LEADS,
} from "../services/leadPoolService.js";

const getAffiliateId = (req) => req.user?.id || req.user?.affiliateId || null;

// 1. Repassar Lead para Vendas / Pós-Vendas (Handover)
export const handoverLead = async (req, res) => {
  const { id: leadId } = req.params;
  const { selectedPackage, finalValue, offerDetails } = req.body ?? {};
  const affiliateId = getAffiliateId(req);

  if (!affiliateId) {
    return res
      .status(401)
      .json({ error: "Sessão inválida. Usuário não identificado." });
  }

  const pkgInfo = getPackageByCode(selectedPackage);
  if (!pkgInfo && selectedPackage !== "ENTERPRISE") {
    return res.status(400).json({ error: "Pacote selecionado inválido." });
  }

  if (!finalValue || !String(finalValue).trim()) {
    return res.status(400).json({ error: "Informe o valor negociado." });
  }

  try {
    // 404 genérico se não existir ou pertencer a outro consultor (anti-IDOR)
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, affiliateId },
    });

    if (!lead) {
      return res
        .status(404)
        .json({ error: "Lead não encontrado na sua carteira." });
    }

    if (["WAITING_INTERNAL_REVIEW", "DEAL_CLOSED"].includes(lead.status)) {
      return res
        .status(409)
        .json({ error: "Este lead já foi enviado para fechamento." });
    }

    const existingDeal = await prisma.deal.findUnique({ where: { leadId } });
    if (existingDeal && existingDeal.affiliateId !== affiliateId) {
      return res
        .status(404)
        .json({ error: "Lead não encontrado na sua carteira." });
    }
    if (existingDeal?.asaasPaymentId) {
      return res.status(409).json({
        error:
          "Já existe uma cobrança emitida para esta venda. Fale com o financeiro para alterações.",
      });
    }

    const isEnterprise =
      pkgInfo?.plan === "ENTERPRISE" || selectedPackage === "ENTERPRISE";
    const dealStatus = isEnterprise
      ? "WAITING_PRICING_SLA"
      : "WAITING_FINANCIAL_VALIDATION";

    const result = await prisma.$transaction(async (tx) => {
      // Update guardado com affiliateId e status válido (fecha janela de concorrência)
      const guard = await tx.lead.updateMany({
        where: {
          id: leadId,
          affiliateId,
          status: { notIn: ["WAITING_INTERNAL_REVIEW", "DEAL_CLOSED", "POOL", "DISCARDED"] },
        },
        data: { status: "WAITING_INTERNAL_REVIEW" },
      });

      if (guard.count === 0) {
        throw Object.assign(new Error("Lead indisponível para fechamento."), {
          statusCode: 409,
        });
      }

      const newDeal = await tx.deal.upsert({
        where: { leadId },
        update: {
          affiliateId,
          selectedPackage: String(selectedPackage),
          finalValue: String(finalValue).trim(),
          offerDetails: String(offerDetails || "").trim(),
          status: dealStatus,
        },
        create: {
          leadId,
          affiliateId,
          selectedPackage: String(selectedPackage),
          finalValue: String(finalValue).trim(),
          offerDetails: String(offerDetails || "").trim(),
          status: dealStatus,
        },
      });

      return { leadId, status: "WAITING_INTERNAL_REVIEW", deal: newDeal };
    });

    return res.status(200).json({
      message: "Venda repassada para validação interna com sucesso!",
      data: result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error("❌ [Handover Exception Error]:", error);
    return res.status(500).json({
      error: "Erro interno ao registrar handover de venda.",
    });
  }
};

// 2. Buscar agendamentos do consultor logado
export const getMyLeads = async (req, res) => {
  const affiliateId = getAffiliateId(req);

  if (!affiliateId) {
    return res.status(401).json({ error: "Sessão inválida ou expirada." });
  }

  try {
    const myLeads = await prisma.lead.findMany({
      where: { affiliateId },
      orderBy: { claimedAt: "desc" },
    });

    return res.json(myLeads);
  } catch (error) {
    console.error("Erro ao buscar agendamentos:", error);
    return res.status(500).json({ error: "Erro ao carregar agendamentos." });
  }
};

// 3. Reivindicar/Agendar Lead (4a: contagem + reserva atômica contra race condition)
export const claimLead = async (req, res) => {
  const { cnpj, companyName, contactName } = req.body ?? {};
  const affiliateId = getAffiliateId(req);

  if (!affiliateId) {
    return res
      .status(401)
      .json({ error: "Sessão inválida. Usuário não identificado." });
  }

  const cleanCnpj = onlyDigits(cnpj);
  if (!isValidCnpj(cleanCnpj)) {
    return res.status(400).json({ error: "CNPJ inválido." });
  }

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      // Verifica se já pertence ao próprio consultor antes de checar o limite
      const existing = await tx.lead.findUnique({
        where: { cnpj: cleanCnpj },
      });

      if (existing) {
        if (existing.affiliateId === affiliateId) {
          return {
            status: 200,
            body: {
              message: "Este lead já está na sua carteira.",
              lead: existing,
            },
          };
        }
        if (existing.affiliateId) {
          return {
            status: 409,
            body: { error: "Este CNPJ já pertence a outro consultor." },
          };
        }
        if (
          existing.status !== "POOL" ||
          (existing.availableAt && existing.availableAt > new Date())
        ) {
          return {
            status: 409,
            body: { error: "Este CNPJ está temporariamente indisponível." },
          };
        }
      }

      // Checa limite de leads ativos dentro da transação
      const active = await countActiveLeads(affiliateId, tx);
      if (active >= MAX_ACTIVE_LEADS) {
        return {
          status: 409,
          body: {
            error: `Você já tem ${MAX_ACTIVE_LEADS} leads em negociação. Finalize ou libere algum antes de reservar outro.`,
          },
        };
      }

      // Caso A: Lead livre no pool -> updateMany atômico
      if (existing) {
        const taken = await tx.lead.updateMany({
          where: {
            id: existing.id,
            cnpj: cleanCnpj,
            affiliateId: null,
            status: "POOL",
            availableAt: { lte: new Date() },
          },
          data: {
            affiliateId,
            status: "COMMERCIAL_CONTACT",
            claimedAt: new Date(),
          },
        });

        if (taken.count === 0) {
          return {
            status: 409,
            body: {
              error: "Este CNPJ acabou de ser reservado por outro consultor.",
            },
          };
        }

        const lead = await tx.lead.findUnique({ where: { id: existing.id } });
        return {
          status: 200,
          body: { message: "Lead reservado com sucesso!", lead },
        };
      }

      // Caso B: Contato novo trazido pelo consultor -> protegido por @unique(cnpj)
      const lead = await tx.lead.create({
        data: {
          cnpj: cleanCnpj,
          companyName: companyName || "Razão Social não informada",
          contactName: contactName || companyName || "Contato Principal",
          affiliateId,
          status: "COMMERCIAL_CONTACT",
          claimedAt: new Date(),
          source: "CONSULTOR",
        },
      });

      return {
        status: 200,
        body: { message: "Lead reservado com sucesso!", lead },
      };
    });

    return res.status(outcome.status).json(outcome.body);
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        error: "Este CNPJ acabou de ser reservado por outro consultor.",
      });
    }
    console.error("❌ [claimLead]:", error);
    return res.status(500).json({ error: "Erro ao reservar lead." });
  }
};

// 4. Consultar CNPJ (4b: nunca vaza leadId de outro consultor)
export const consultCnpjAndCheckOwnership = async (req, res) => {
  const { cnpj } = req.params;
  const currentAffiliateId = getAffiliateId(req);

  const cleanCnpj = cnpj ? cnpj.replace(/\D/g, "") : "";

  if (cleanCnpj.length !== 14) {
    return res
      .status(400)
      .json({ error: "CNPJ inválido. Digite os 14 dígitos." });
  }

  try {
    const existingLead = await prisma.lead.findUnique({
      where: { cnpj: cleanCnpj },
      select: { id: true, affiliateId: true },
    });

    const apiResponse = await fetch(
      `https://brasilapi.com.br/api/cnpj/v1/${cleanCnpj}`,
      {
        headers: { "User-Agent": "SejaPulso-B2B-App/1.0" },
      },
    );

    if (apiResponse.status === 404) {
      return res
        .status(404)
        .json({ error: "CNPJ não encontrado na base da Receita Federal." });
    }

    if (!apiResponse.ok) {
      return res.status(502).json({
        error:
          "Serviço da Receita Federal/BrasilAPI temporariamente indisponível.",
      });
    }

    const brasilData = await apiResponse.json();

    const isClaimedByAnother = Boolean(
      existingLead?.affiliateId &&
        existingLead.affiliateId !== currentAffiliateId,
    );
    const isClaimedByMe = Boolean(
      existingLead?.affiliateId &&
        existingLead.affiliateId === currentAffiliateId,
    );

    const companyData = toCompanyData(brasilData, cleanCnpj);
    const intelligence = isClaimedByAnother
      ? null
      : await getFreePitch(companyData);

    return res.json({
      status: isClaimedByAnother ? "BLOCKED" : "AVAILABLE",
      isClaimed: Boolean(existingLead?.affiliateId),
      isOwnedByMe: isClaimedByMe,
      claimedByConsultant: isClaimedByAnother ? "Outro consultor" : null,
      // Anti-IDOR: só expõe o ID interno se o lead já for do consultor logado
      leadId: isClaimedByMe ? existingLead.id : null,
      cnpj: cleanCnpj,
      companyName: brasilData.razao_social || "Razão Social não informada",
      tradeName:
        brasilData.nome_fantasia ||
        brasilData.razao_social ||
        "Nome Fantasia não informado",
      registrationStatus: brasilData.descricao_situacao_cadastral || "ATIVA",
      cnaeCode: brasilData.cnae_fiscal || "",
      cnaeDescription: brasilData.cnae_fiscal_descricao || "Atividade Geral",
      location: `${brasilData.municipio || "Cidade"} / ${brasilData.uf || "UF"}`,
      officialPhone:
        brasilData.ddd_telefone_1 || brasilData.telefone_1 || "Não informado",
      officialEmail: brasilData.email || "Não informado",
      intelligence,
    });
  } catch (error) {
    console.error("❌ [Backend Error - Consulta CNPJ]:", error);
    return res
      .status(500)
      .json({ error: "Erro interno ao consultar dados do CNPJ no servidor." });
  }
};

// 5. Listar todos os leads (Admin)
export const listLeads = async (req, res) => {
  try {
    const leads = await prisma.lead.findMany({
      orderBy: { claimedAt: "desc" },
    });
    return res.json(leads);
  } catch (error) {
    console.error("❌ [listLeads Exception Error]:", error);
    return res.status(500).json({
      error: "Erro ao buscar a base de leads.",
    });
  }
};

// 6. Retorna todas as vendas/handovers do consultor
export const getMyDeals = async (req, res) => {
  const affiliateId = getAffiliateId(req);

  if (!affiliateId) {
    return res
      .status(401)
      .json({ error: "Sessão inválida. Usuário não identificado." });
  }

  try {
    const deals = await prisma.deal.findMany({
      where: { affiliateId },
      include: {
        lead: {
          select: {
            id: true,
            companyName: true,
            cnpj: true,
            contactPhone: true,
            contactEmail: true,
            status: true,
          },
        },
        commissions: {
          select: {
            id: true,
            kind: true,
            status: true,
            amountCents: true,
            appliedRate: true,
            releaseAt: true,
            paidAt: true,
          },
        },
      },
      orderBy: { closedAt: "desc" },
    });

    return res.json(deals);
  } catch (error) {
    console.error(
      "❌ [Backend Error] Falha ao buscar vendas do consultor:",
      error,
    );
    return res.status(500).json({
      error: "Erro ao carregar vendas e comissões.",
    });
  }
};