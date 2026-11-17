import { prisma } from "../config/db.js";
import { TIERS, RATE_MATRIX, tierIndexForSales, monthRangeSP } from "../utils/commissionRules.js";
import { countSalesInRange, holdDays } from "../services/commissionService.js";

// Comissões ainda sem pagamento, por etapa
const PENDING = ["HELD", "WAITING_INVOICE", "INVOICE_SUBMITTED"];

const sumCents = (rows, statuses) =>
  rows.filter((c) => statuses.includes(c.status)).reduce((acc, c) => acc + (c.amountCents || 0), 0);

// GET /api/leads/my-summary  (Visão Geral do consultor)
export const getMySummary = async (req, res) => {
  const affiliateId = req.user?.id || req.user?.affiliateId;
  if (!affiliateId) return res.status(401).json({ error: "Sessão inválida." });

  try {
    const now = new Date();
    const cur = monthRangeSP(now, 0);
    const prev = monthRangeSP(now, 1);

    const [salesThisMonth, salesLastMonth, salesTotal, commissions] = await Promise.all([
      countSalesInRange(prisma, affiliateId, cur.start, cur.end),
      countSalesInRange(prisma, affiliateId, prev.start, prev.end),
      countSalesInRange(prisma, affiliateId, new Date(0), new Date("2100-01-01")),
      prisma.commission.findMany({
        where: { affiliateId },
        select: { status: true, amountCents: true },
      }),
    ]);

    // Tier de hoje = vendas do mês passado. Tier do mês que vem = vendas deste mês.
    const tierIndex = tierIndexForSales(salesLastMonth);
    const projectedIndex = tierIndexForSales(salesThisMonth);
    const goal = TIERS.find((t) => t.index === projectedIndex + 1) || null;

    return res.json({
      holdDays: holdDays(),
      tier: { index: tierIndex, name: TIERS[tierIndex - 1].name, rates: columnFor(tierIndex) },
      month: {
        sales: salesThisMonth,
        lastMonthSales: salesLastMonth,
        projectedTierName: TIERS[projectedIndex - 1].name,
        goalTierName: goal?.name ?? null,
        goalSales: goal?.minSales ?? null,
        missing: goal ? Math.max(0, goal.minSales - salesThisMonth) : 0,
      },
      totalSales: salesTotal,
      balances: {
        pendingCents: sumCents(commissions, PENDING),
        availableCents: sumCents(commissions, ["APPROVED"]),
        paidCents: sumCents(commissions, ["PAID"]),
      },
    });
  } catch (error) {
    console.error("❌ [getMySummary]:", error);
    return res.status(500).json({ error: "Erro ao carregar o resumo." });
  }
};

// Percentual por faixa para o tier atual: { START: 8, STANDARD: 10, ... }
const columnFor = (tierIndex) =>
  Object.fromEntries(Object.entries(RATE_MATRIX).map(([band, byTier]) => [band, byTier[tierIndex]]));

// POST /api/leads/commissions/:id/invoice   body: { invoiceUrl }
// O consultor informa o link da NF de serviço (prefeitura/Drive). Admin valida depois.
export const submitCommissionInvoice = async (req, res) => {
  const affiliateId = req.user?.id || req.user?.affiliateId;
  if (!affiliateId) return res.status(401).json({ error: "Sessão inválida." });

  const invoiceUrl = String(req.body?.invoiceUrl || "").trim();
  if (!/^https:\/\/\S{6,500}$/i.test(invoiceUrl)) {
    return res.status(400).json({ error: "Informe o link (https://) da Nota Fiscal." });
  }

  try {
    const r = await prisma.commission.updateMany({
      where: { id: req.params.id, affiliateId, status: "WAITING_INVOICE" },
      data: { status: "INVOICE_SUBMITTED", invoiceUrl, invoiceUploaded: new Date() },
    });
    if (r.count === 0) {
      return res.status(409).json({ error: "Esta comissão não está aguardando NF." });
    }
    return res.json({ message: "NF enviada. O financeiro vai validar." });
  } catch (error) {
    console.error("❌ [submitCommissionInvoice]:", error);
    return res.status(500).json({ error: "Erro ao enviar a NF." });
  }
};