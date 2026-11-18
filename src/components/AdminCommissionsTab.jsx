import React, { useState, useEffect, useCallback } from "react";
import { RefreshCw, Copy, ExternalLink, CheckCircle, XCircle } from "lucide-react";
import { apiRequest } from "../services/api";

const FILTERS = [
  { id: "INVOICE_SUBMITTED", label: "NF/recibo enviado" },
  { id: "APPROVED", label: "Aprovadas (pagar PIX)" },
  { id: "WAITING_INVOICE", label: "Aguardando NF" },
  { id: "HELD", label: "Prazo de desistência" },
  { id: "PAID", label: "Pagas" },
  { id: "CANCELLED", label: "Canceladas" },
  { id: "REVERSED", label: "Estornadas após pagas" },
];

const brl = (cents) =>
  ((cents || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "—");

export const AdminCommissionsTab = () => {
  const [status, setStatus] = useState("INVOICE_SUBMITTED");
  const [data, setData] = useState({ commissions: [], totals: {} });
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await apiRequest(`/admin/commissions?status=${status}`, "GET"));
    } catch (err) {
      setError(err.message || "Erro ao carregar comissões.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (id, action, body, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusyId(id);
    setMsg("");
    setError("");
    try {
      const r = await apiRequest(`/admin/commissions/${id}/${action}`, "PATCH", body || null);
      setMsg(r?.message || "Feito.");
      setRejecting(null);
      setReason("");
      await load();
    } catch (err) {
      setError(err.message || "Erro ao atualizar.");
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const copyPix = async (key) => {
    try {
      await navigator.clipboard.writeText(key);
      setMsg("Chave PIX copiada.");
    } catch {
      setMsg(`Chave PIX: ${key}`);
    }
  };

  const t = data.totals || {};

  return (
    <section className="bg-[#111D3A] rounded-2xl border border-[#1E2D50] p-6 shadow-xl space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-base font-bold text-white">Comissões & PIX</h2>
          <p className="text-xs text-gray-400 mt-1">
            Confira a NF/recibo, aprove, pague por PIX e marque como paga. Cada ação só vale se a comissão
            ainda estiver no estado anterior.
          </p>
        </div>
        <button
          onClick={load}
          className="text-xs text-gray-300 border border-[#1E2D50] rounded-lg px-3 py-1.5 flex items-center gap-1.5 hover:border-[#00F5D4]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Atualizar
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setStatus(f.id)}
            className={`text-xs px-3 py-1.5 rounded-lg border transition ${
              status === f.id
                ? "bg-[#00F5D4] text-[#0B132B] border-[#00F5D4] font-bold"
                : "text-gray-300 border-[#1E2D50] hover:border-[#00F5D4]"
            }`}
          >
            {f.label}
            <span className="ml-1.5 font-mono opacity-80">
              {t[f.id] ? `${t[f.id].count} · ${brl(t[f.id].cents)}` : "0"}
            </span>
          </button>
        ))}
      </div>

      {msg && <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-xl text-xs">{msg}</div>}
      {error && <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl text-xs">{error}</div>}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#1E2D50] text-gray-400 uppercase font-mono text-[10px]">
              <th className="py-3 px-4">Consultor / PIX</th>
              <th className="py-3 px-4">Venda</th>
              <th className="py-3 px-4">Comissão</th>
              <th className="py-3 px-4">Prazo / NF</th>
              <th className="py-3 px-4 text-right">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E2D50]">
            {data.commissions.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-gray-500 font-mono">
                  Nada neste estado.
                </td>
              </tr>
            ) : (
              data.commissions.map((c) => (
                <tr key={c.id} className="align-top hover:bg-[#0B132B]/50">
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-white">{c.affiliate?.companyName || c.affiliate?.responsible}</p>
                    <p className="text-[10px] text-gray-400">{c.affiliate?.email}</p>
                    {c.affiliate?.pixKey ? (
                      <button
                        onClick={() => copyPix(c.affiliate.pixKey)}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-mono text-[#00F5D4]"
                      >
                        <Copy className="w-3 h-3" /> {c.affiliate.pixKey}
                      </button>
                    ) : (
                      <p className="mt-1 text-[11px] text-amber-400">Sem chave PIX cadastrada</p>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="text-white">{c.deal?.lead?.companyName || "—"}</p>
                    <p className="text-[10px] text-gray-400 font-mono">
                      {c.deal?.selectedPackage} · {c.deal?.finalValue}
                    </p>
                    <p className="text-[10px] text-gray-500">
                      {c.kind === "BALANCE" ? "Saldo (2ª parcela)" : "Sinal (1ª parcela)"}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 font-mono">
                    <p className="text-emerald-400 font-bold">{brl(c.amountCents)}</p>
                    <p className="text-[10px] text-gray-400">
                      {c.appliedRate}% sobre {brl(c.baseCents)}
                    </p>
                    <p className="text-[10px] text-gray-500">
                      {c.band} · tier {c.tierIndex}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-[11px] text-gray-300">
                    <p>Libera em {fmt(c.releaseAt)}</p>
                    {c.invoiceUrl ? (
                      <a
                        href={c.invoiceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#00F5D4] mt-1"
                      >
                        <ExternalLink className="w-3 h-3" /> Ver NF/recibo
                      </a>
                    ) : (
                      <p className="text-gray-500 mt-1">Sem documento</p>
                    )}
                    {c.cancelReason && <p className="text-[10px] text-amber-400 mt-1">{c.cancelReason}</p>}
                    {c.paidAt && <p className="text-[10px] text-gray-400 mt-1">Paga em {fmt(c.paidAt)}</p>}
                  </td>
                  <td className="py-3.5 px-4 text-right space-y-2">
                    {c.status === "INVOICE_SUBMITTED" && (
                      <>
                        <button
                          disabled={busyId === c.id}
                          onClick={() => act(c.id, "approve")}
                          className="bg-[#00F5D4] text-[#0B132B] font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Aprovar
                        </button>
                        {rejecting === c.id ? (
                          <div className="space-y-1.5">
                            <input
                              value={reason}
                              onChange={(e) => setReason(e.target.value)}
                              placeholder="Motivo (opcional)"
                              className="w-full bg-[#0B132B] border border-[#1E2D50] rounded-lg px-2 py-1 text-xs text-white"
                            />
                            <button
                              disabled={busyId === c.id}
                              onClick={() => act(c.id, "reject-invoice", { reason })}
                              className="bg-red-500/20 text-red-400 border border-red-500/30 px-3 py-1 rounded-lg"
                            >
                              Confirmar recusa
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setRejecting(c.id)}
                            className="block ml-auto text-red-400 border border-red-500/30 px-3 py-1.5 rounded-lg inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Recusar
                          </button>
                        )}
                      </>
                    )}
                    {c.status === "WAITING_INVOICE" && (
                      <button
                        disabled={busyId === c.id}
                        onClick={() =>
                          act(c.id, "approve", null, "Aprovar sem NF/recibo? Use só se o documento foi dispensado.")
                        }
                        className="text-gray-300 border border-[#1E2D50] px-3 py-1.5 rounded-lg"
                      >
                        Dispensar NF e aprovar
                      </button>
                    )}
                    {c.status === "APPROVED" && (
                      <button
                        disabled={busyId === c.id}
                        onClick={() =>
                          act(c.id, "pay", null, `Confirma que o PIX de ${brl(c.amountCents)} já foi enviado?`)
                        }
                        className="bg-[#00F5D4] text-[#0B132B] font-bold px-3 py-1.5 rounded-lg disabled:opacity-50"
                      >
                        Marcar PIX pago
                      </button>
                    )}
                    {["HELD", "PAID", "CANCELLED", "REVERSED"].includes(c.status) && (
                      <span className="text-gray-500 font-mono">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};