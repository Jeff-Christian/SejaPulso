import { prisma } from "../config/db.js";
import { RATE_MATRIX, MIN_SALE_CENTS } from "../utils/commissionRules.js";
import { holdDays } from "../services/commissionService.js";
import { contractConfig } from "../utils/ContractConfig.js";

const isHttps = (u) => /^https:\/\/\S{6,500}$/i.test(u);

// GET /api/leads/my-contract  (consultor)
export const getMyContract = async (req, res) => {
  try {
    const me = await prisma.affiliate.findUnique({
      where: { id: req.user.id },
      select: { contractSigned: true, contractSignedAt: true, contractVersion: true, contractSignUrl: true },
    });
    if (!me) return res.status(404).json({ error: "Consultor não encontrado." });

    const cfg = contractConfig();
    return res.json({
      required: cfg.required,
      draft: cfg.draft,
      version: cfg.version,
      pdfUrl: cfg.pdfUrl,
      signUrl: me.contractSignUrl || cfg.defaultSignUrl,
      signed: me.contractSigned,
      signedAt: me.contractSignedAt,
      signedVersion: me.contractVersion,
      // Resumo gerado das mesmas regras que calculam a comissão: nunca diverge do sistema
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

// PATCH /api/admin/affiliates/:id/contract   body: { signed?: boolean, signUrl?: string|null }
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