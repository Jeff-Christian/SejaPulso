import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  consultCnpjAndCheckOwnership,
  listLeads,
  claimLead,
  getMyLeads,
  handoverLead,
  getMyDeals,
} from "../controllers/leadController.js";

import {
  getPool,
  getPoolFacets,
  nextLead,
  claimFromPool,
  tabulateLead,
} from "../controllers/leadPoolController.js";

import {
  generatePitch,
  getLeadPitch,
  getQuota,
} from "../controllers/pitchController.js";

import {
  getOnboarding,
  markOnboardingSeen,
  dismissOnboarding,
} from "../controllers/OnboardingController.js";

import {
  authenticateToken,
  requireAdmin,
} from "../middlewares/authMiddleware.js";

import {
  getMySummary,
  submitCommissionInvoice,
} from "../controllers/salesSummaryController.js";

import { requireSignedContract } from "../middlewares/contractGate.js";
import { getMyContract, acceptMyContract } from "../controllers/contractController.js";

const router = Router();

// Middleware de autenticação aplicado a todas as rotas de /leads
router.use(authenticateToken);

// Limite por consultor (não por IP), já que a rota exige login
const consultLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  keyGenerator: (req) => req.user.id,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Muitas consultas seguidas. Aguarde um minuto e tente de novo.",
  },
});

const poolLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  keyGenerator: (req) => req.user.id,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Muitas requisições. Aguarde um instante." },
});

const pitchLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  keyGenerator: (req) => req.user.id,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Muitas gerações seguidas. Aguarde um minuto." },
});

// Primeiros passos do consultor (onboarding)
router.get("/onboarding", getOnboarding);
router.post("/onboarding/seen", markOnboardingSeen);
router.post("/onboarding/dismiss", dismissOnboarding);

// Contrato do consultor
router.get("/my-contract", getMyContract);
router.post("/my-contract/accept", acceptMyContract);

// Rotas de resumo de vendas e comissões
router.get("/my-summary", getMySummary);
router.post("/commissions/:id/invoice", submitCommissionInvoice);

// Rotas de leads e negócios
router.get("/my-leads", getMyLeads);
router.get("/consult/:cnpj", consultLimiter, consultCnpjAndCheckOwnership);
router.get("/", requireAdmin, listLeads);
router.post("/claim", requireSignedContract, claimLead);
router.get("/my-deals", getMyDeals);
router.post("/:id/handover", requireSignedContract, handoverLead);

// Rotas do pool de leads
router.get("/pool", poolLimiter, getPool);
router.get("/pool/facets", poolLimiter, getPoolFacets);
router.post("/pool/next", poolLimiter, requireSignedContract, nextLead);
router.post("/pool/:id/claim", requireSignedContract, claimFromPool);
router.post("/:id/tabulate", tabulateLead);

// Rota para gerar pitch (abordagem) para o lead
router.post("/consult/:cnpj/pitch", pitchLimiter, generatePitch);
router.get("/ai-quota", getQuota);
router.get("/:id/pitch", getLeadPitch);

export default router;