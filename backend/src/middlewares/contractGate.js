import { prisma } from "../config/db.js";
import { contractConfig } from "../utils/ContractConfig.js";

// middlewares/contractGate.js
// Bloqueia reservar lead e enviar venda enquanto o contrato não estiver assinado.
// Só atua com CONTRACT_REQUIRED=true; Admin nunca é bloqueado.
export const requireSignedContract = async (req, res, next) => {
  if (!contractConfig().required || req.user?.role === "ADMIN") return next();
  try {
    const me = await prisma.affiliate.findUnique({
      where: { id: req.user.id },
      select: { contractSigned: true },
    });
    if (me?.contractSigned) return next();
    return res.status(403).json({
      error: "Assine o contrato do programa para reservar leads e enviar vendas. Veja a aba \"Meu Contrato\".",
      code: "CONTRACT_REQUIRED",
    });
  } catch (error) {
    console.error("❌ [requireSignedContract]:", error);
    return res.status(500).json({ error: "Erro ao verificar o contrato." });
  }
};