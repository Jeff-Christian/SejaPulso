import crypto from "crypto";
import { prisma } from "../config/db.js";
import { RATE_MATRIX, MIN_SALE_CENTS } from "../utils/commissionRules.js";
import { holdDays } from "../services/commissionService.js";
import { contractConfig } from "../utils/ContractConfig.js";

const isHttps = (u) => /^https:\/\/\S{6,500}$/i.test(u);

const extractClientIp = (req) => {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
};

// Texto canônico vinculante das cláusulas essenciais (usado no cálculo do hash SHA-256)
const buildTermsPayload = (version) => {
  const days = holdDays();
  const text = [
    `PULSO TECH - TERMO DE PARCERIA COMERCIAL B2B E NON-BYPASS (VERSÃO ${version})`,
    "1. NATUREZA B2B: Relação comercial autônoma entre pessoas jurídicas (MEI/PJ), sem vínculo empregatício, subordinação ou exclusividade de jornada.",
    "2. CLÁUSULA NON-BYPASS (NÃO-CIRCUNVENÇÃO): É expressamente vedado ao Consultor Parceiro desviar clientes prospectados na plataforma, realizar cobranças diretas em conta própria ou negociar serviços concorrentes por fora da Pulso Tech pelo prazo de 12 (doze) meses a contar da reserva/registro do lead, sob pena de descredenciamento imediato, perda de comissões pendentes e multa contratual.",
    "3. SIGILO E LGPD: Os dados de empresas obtidos no Pool B2B destinam-se exclusivamente à prospecção comercial da Pulso Tech, sendo proibida sua exportação, venda ou compartilhamento com terceiros.",
    `4. COMISSIONAMENTO E PAGAMENTO: Incide sobre o valor bruto efetivamente pago pelo cliente (sinal e saldo) na conta oficial Asaas da Pulso Tech, liberado após ${days} dias de prazo de desistência mediante emissão de documento fiscal/recibo válido e transferência via PIX.`,
  ].join("\n");

  const hash = crypto.createHash("sha256").update(text, "utf8").digest("hex");
  return { text, hash };
};

// GET /api/leads/my-contract (consultor)
export const getMyContract = async (req, res) => {
  try {
    const cfg = contractConfig();
    const { text: termsText, hash: termsHash } = buildTermsPayload(cfg.version);

    const me = await prisma.affiliate.findUnique({
      where: { id: req.user.id },
      select: {
        contractSigned: true,
        contractSignedAt: true,
        contractVersion: true,
        contractSignUrl: true,
        contractAcceptances: {
          where: { contractVersion: cfg.version, documentHash: termsHash },
          orderBy: { acceptedAt: "desc" },
          take: 1,
          select: { id: true, acceptedAt: true, ipAddress: true, documentHash: true, contractVersion: true },
        },
      },
    });
    if (!me) return res.status(404).json({ error: "Consultor não encontrado." });

    const acceptance = me.contractAcceptances[0] || null;

    return res.json({
      required: cfg.required,
      draft: cfg.draft,
      version: cfg.version,
      pdfUrl: cfg.pdfUrl,
      signUrl: me.contractSignUrl || cfg.defaultSignUrl,
      signed: me.contractSigned,
      signedAt: me.contractSignedAt,
      signedVersion: me.contractVersion,
      termsText,
      termsHash,
      accepted: Boolean(acceptance),
      acceptance,
      summary: {
        rates: RATE_MATRIX,
        holdDays: holdDays(),
        minSaleCents: MIN_SALE_CENTS,
      },
    });
  } catch (error) {
    console.error("❌ [getMyContract]:", error);
    return res.status(500).json({ error: "Erro ao carregar o contrato." });
  }
};

// POST /api/leads/my-contract/accept (consultor registra aceite eletrônico anti-bypass)
export const acceptMyContract = async (req, res) => {
  try {
    const { accepted } = req.body ?? {};
    if (accepted !== true) {
      return res.status(400).json({ error: "Você precisa marcar a caixa de ciência e concordância com os termos." });
    }

    const cfg = contractConfig();
    const { text: termsText, hash: termsHash } = buildTermsPayload(cfg.version);
    const ipAddress = extractClientIp(req);
    const userAgent = String(req.headers["user-agent"] || "").slice(0, 500) || null;

    // Evita duplicidade caso já tenha aceitado exatamente esta versão e hash
    const existing = await prisma.contractAcceptanceLog.findFirst({
      where: {
        affiliateId: req.user.id,
        contractVersion: cfg.version,
        documentHash: termsHash,
      },
      orderBy: { acceptedAt: "desc" },
    });

    if (existing) {
      return res.json({ message: "Aceite já registrado anteriormente.", acceptance: existing });
    }

    const log = await prisma.contractAcceptanceLog.create({
      data: {
        affiliateId: req.user.id,
        contractVersion: cfg.version,
        documentHash: termsHash,
        termsSnapshot: termsText,
        ipAddress,
        userAgent,
      },
      select: { id: true, acceptedAt: true, ipAddress: true, documentHash: true, contractVersion: true },
    });

    return res.status(201).json({
      message: "Aceite eletrônico registrado com sucesso.",
      acceptance: log,
    });
  } catch (error) {
    console.error("❌ [acceptMyContract]:", error);
    return res.status(500).json({ error: "Erro ao registrar o aceite eletrônico." });
  }
};

// PATCH /api/admin/affiliates/:id/contract body: { signed?: boolean, signUrl?: string|null }
export const adminSetContract = async (req, res) => {
  const { signed, signUrl } = req.body ?? {};
  const data = {};

  if (typeof signed === "boolean") {
    data.contractSigned = signed;
    data.contractSignedAt = signed ? new Date() : null;
    data.contractVersion = signed ? contractConfig().version : null;
  }
  if (signUrl !== undefined) {
    if (signUrl !== null && signUrl !== "" && !isHttps(String(signUrl).trim())) {
      return res.status(400).json({ error: "O link de assinatura precisa começar com https://" });
    }
    data.contractSignUrl = signUrl ? String(signUrl).trim() : null;
  }
  if (Object.keys(data).length === 0) return res.status(400).json({ error: "Nada para atualizar." });

  try {
    const a = await prisma.affiliate.update({
      where: { id: req.params.id },
      data,
      select: { id: true, contractSigned: true, contractSignedAt: true, contractVersion: true, contractSignUrl: true },
    });
    return res.json({ message: "Contrato atualizado.", affiliate: a });
  } catch (error) {
    if (error.code === "P2025") return res.status(404).json({ error: "Consultor não encontrado." });
    console.error("❌ [adminSetContract]:", error);
    return res.status(500).json({ error: "Erro ao atualizar o contrato." });
  }
};