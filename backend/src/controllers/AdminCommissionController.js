import { prisma } from "../config/db.js";

const VALID_FILTERS = ["HELD", "WAITING_INVOICE", "INVOICE_SUBMITTED", "APPROVED", "PAID", "CANCELLED", "REVERSED"];

const dealSelect = {
  id: true,
  selectedPackage: true,
  finalValue: true,
  status: true,
  lead: { select: { companyName: true, cnpj: true } },
};

// GET /admin/commissions?status=INVOICE_SUBMITTED
// Sem status: tudo que ainda exige ação do Admin (NF enviada, aprovadas a pagar) + visão por etapa.
export const listCommissions = async (req, res) => {
  try {
    const status = String(req.query.status || "");
    const where = VALID_FILTERS.includes(status) ? { status } : {};

    const [rows, grouped] = await Promise.all([
      prisma.commission.findMany({
        where,
        include: {
          affiliate: { select: { id: true, companyName: true, responsible: true, email: true, pixKey: true } },
          deal: { select: dealSelect },
        },
        orderBy: [{ releaseAt: "asc" }],
        take: 200,
      }),
      prisma.commission.groupBy({ by: ["status"], _count: { _all: true }, _sum: { amountCents: true } }),
    ]);

    const totals = Object.fromEntries(
      grouped.map((g) => [g.status, { count: g._count._all, cents: g._sum.amountCents || 0 }]),
    );
    return res.json({ commissions: rows, totals });
  } catch (error) {
    console.error("❌ [listCommissions]:", error);
    return res.status(500).json({ error: "Erro ao listar comissões." });
  }
};

// Transição protegida pelo estado de origem: clique duplo ou duas abas não duplicam nada.
const transition = (from, data, okMessage) => async (req, res) => {
  try {
    const r = await prisma.commission.updateMany({
      where: { id: req.params.id, status: { in: from } },
      data: typeof data === "function" ? data(req) : data,
    });
    if (r.count === 0) {
      return res.status(409).json({ error: "A comissão não está mais neste estado. Atualize a lista." });
    }
    return res.json({ message: okMessage });
  } catch (error) {
    console.error("❌ [commission transition]:", error);
    return res.status(500).json({ error: "Erro ao atualizar a comissão." });
  }
};

// NF/recibo conferido (ou dispensado pelo Admin) -> pronta para pagar
export const approveCommission = transition(
  ["INVOICE_SUBMITTED", "WAITING_INVOICE"],
  { status: "APPROVED" },
  "Comissão aprovada. Falta pagar por PIX.",
);

// NF recusada: volta para o consultor enviar de novo
export const rejectInvoice = transition(
  ["INVOICE_SUBMITTED"],
  (req) => ({
    status: "WAITING_INVOICE",
    invoiceUrl: null,
    invoiceUploaded: null,
    cancelReason: req.body?.reason ? `NF recusada: ${String(req.body.reason).slice(0, 200)}` : "NF recusada",
  }),
  "NF recusada. O consultor poderá enviar outra.",
);

// PIX feito: registra o pagamento
export const markCommissionPaid = transition(
  ["APPROVED"],
  { status: "PAID", paidAt: new Date() },
  "Comissão marcada como paga.",
);