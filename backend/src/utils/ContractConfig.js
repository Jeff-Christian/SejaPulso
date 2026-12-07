// Configuração do contrato (utils/contractConfig.js).
// O texto do contrato fica no PDF/provedor de assinatura; aqui só ficam versão, links e o interruptor do bloqueio.
//
// .env:
//   CONTRACT_VERSION=1.0            versão em vigor (muda quando o advogado fechar o texto)
//   CONTRACT_STATUS=DRAFT           DRAFT enquanto estiver em revisão; FINAL quando o texto estiver aprovado
//   CONTRACT_PDF_URL=https://...    link do PDF para leitura (Drive, provedor, site)
//   CONTRACT_SIGN_URL=https://...   link de assinatura padrão (usado se o consultor não tiver link próprio)
//   CONTRACT_REQUIRED=false         true = consultor sem contrato assinado não reserva lead nem envia venda
export const contractConfig = () => ({
  version: process.env.CONTRACT_VERSION || "1.0",
  draft: (process.env.CONTRACT_STATUS || "DRAFT").toUpperCase() !== "FINAL",
  pdfUrl: process.env.CONTRACT_PDF_URL || null,
  defaultSignUrl: process.env.CONTRACT_SIGN_URL || null,
  required: process.env.CONTRACT_REQUIRED === "true",
});