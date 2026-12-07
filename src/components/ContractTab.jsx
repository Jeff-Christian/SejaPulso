import React, { useEffect, useState } from "react";
import { FileText, ExternalLink, CheckCircle, Clock, AlertTriangle } from "lucide-react";
import { apiRequest } from "../services/api";

const BAND_LABEL = { START: "Start", STANDARD: "Standard", PRO: "Pro", ENTERPRISE: "Enterprise" };
const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "");

export const ContractTab = () => {
  const [c, setC] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/leads/my-contract", "GET")
      .then(setC)
      .catch((e) => setError(e.message || "Erro ao carregar o contrato."));
  }, []);

  if (error) return <div className="p-4 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl text-xs">{error}</div>;
  if (!c) return <div className="text-gray-400 font-mono text-xs">Carregando contrato...</div>;

  const contractLink = c.signUrl || c.pdfUrl;

  const steps = [
    {
      done: Boolean(contractLink) || c.signed,
      title: "Baixe o seu contrato",
      hint: "Abra o documento emitido com os seus dados, leia com calma e salve o PDF no seu dispositivo.",
    },
    {
      done: c.signed,
      title: "Assine digitalmente pelo gov.br",
      hint: "Acesse assinador.iti.br com sua conta gov.br (nível Prata ou Ouro), assine o PDF e envie o arquivo assinado para a Pulso Tech.",
    },
    {
      done: c.signed,
      title: "Aguarde a confirmação",
      hint: "O Admin confere a assinatura digital, aplica a assinatura da empresa e libera sua conta.",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-[#111D3A] border border-[#1E2D50] rounded-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <span className="text-xs font-mono text-[#00F5D4] uppercase tracking-wider">Programa de parceiros</span>
            <h2 className="text-xl font-black text-white mt-1">Meu Contrato</h2>
            <p className="text-xs text-gray-400 mt-1">Versão {c.version}{c.draft ? " (minuta em revisão)" : ""}</p>
          </div>
          {c.signed ? (
            <span className="inline-flex items-center gap-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-3 py-1.5 rounded-full text-xs font-bold">
              <CheckCircle className="w-4 h-4" /> Assinado{c.signedAt ? ` em ${fmt(c.signedAt)}` : ""}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 bg-amber-500/10 text-amber-400 border border-amber-500/30 px-3 py-1.5 rounded-full text-xs font-bold">
              <Clock className="w-4 h-4" /> Assinatura pendente
            </span>
          )}
        </div>

        {c.draft && (
          <div className="flex gap-2 items-start bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>O texto do contrato ainda está em revisão jurídica. A assinatura só vale quando o documento for publicado como versão final.</span>
          </div>
        )}

        {!c.signed && c.required && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-xs text-red-300">
            Enquanto o contrato não estiver assinado e confirmado, não é possível reservar leads nem enviar vendas.
          </div>
        )}

        <ol className="space-y-3">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span
                className={`w-6 h-6 shrink-0 rounded-full text-xs font-bold flex items-center justify-center ${
                  s.done ? "bg-[#00F5D4] text-[#0B132B]" : "bg-[#0B132B] border border-[#1E2D50] text-gray-300"
                }`}
              >
                {s.done ? "✓" : i + 1}
              </span>
              <div>
                <p className="text-sm font-bold text-white">{s.title}</p>
                <p className="text-xs text-gray-400">{s.hint}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap gap-3 pt-1">
          {contractLink ? (
            <a
              href={contractLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B132B] bg-[#00F5D4] rounded-lg px-3.5 py-2 hover:opacity-90 transition"
            >
              <FileText className="w-4 h-4" /> Baixar meu contrato (PDF)
            </a>
          ) : (
            <span className="text-xs text-gray-400">
              Seu contrato individual está sendo preparado e será disponibilizado aqui pela Pulso Tech.
            </span>
          )}

          {!c.signed && contractLink && (
            <a
              href="https://assinador.iti.br"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-white border border-[#1E2D50] rounded-lg px-3.5 py-2 hover:border-[#00F5D4] transition"
            >
              <ExternalLink className="w-4 h-4 text-[#00F5D4]" /> Abrir assinador gov.br
            </a>
          )}
        </div>

        {c.signed && c.signedVersion && (
          <p className="text-[11px] text-gray-500 font-mono">Assinado na versão {c.signedVersion}.</p>
        )}
      </div>

      <div className="bg-[#111D3A] border border-[#1E2D50] rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-white">O que o contrato define na plataforma</h3>
        <p className="text-xs text-gray-400">Resumo das regras que o sistema aplica. O texto do contrato prevalece.</p>
        <ul className="list-disc pl-5 text-sm text-gray-300 space-y-1.5">
          <li>Comissão por cada pagamento do cliente (sinal e saldo), sobre o valor bruto pago.</li>
          <li>Prazo de desistência do cliente de {c.summary.holdDays} dias antes da comissão ser liberada.</li>
          <li>Pagamento por PIX, depois da aprovação do documento de recebimento.</li>
          <li>Nível Bronze, Prata ou Ouro conforme as vendas do mês anterior.</li>
        </ul>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#1E2D50] text-gray-400 font-mono uppercase text-[10px]">
                <th className="py-2 px-3">Faixa da venda</th>
                <th className="py-2 px-3">Bronze</th>
                <th className="py-2 px-3">Prata</th>
                <th className="py-2 px-3">Ouro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2D50]">
              {Object.entries(c.summary.rates).map(([band, byTier]) => (
                <tr key={band}>
                  <td className="py-2 px-3 font-bold text-white">{BAND_LABEL[band]}</td>
                  {[1, 2, 3].map((t) => (
                    <td key={t} className="py-2 px-3 font-mono text-[#00F5D4]">{byTier[t]}%</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};