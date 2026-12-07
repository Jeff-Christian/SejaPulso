import React, { useState } from "react";
import { apiRequest } from "../services/api";

// Coluna "Contrato" da lista de consultores ativos (Admin)
export const AdminContractCell = ({ affiliate, onChanged }) => {
  const [editing, setEditing] = useState(false);
  const [url, setUrl] = useState(affiliate.contractSignUrl || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async (body) => {
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/admin/affiliates/${affiliate.id}/contract`, "PATCH", body);
      setEditing(false);
      onChanged?.();
    } catch (err) {
      setError(err.message || "Erro ao atualizar.");
    } finally {
      setBusy(false);
    }
  };

  const signed = affiliate.contractSigned;

  return (
    <div className="space-y-1.5">
      <span
        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border ${
          signed
            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
            : "bg-amber-500/10 text-amber-400 border-amber-500/30"
        }`}
      >
        {signed
          ? `Assinado${affiliate.contractSignedAt ? ` em ${new Date(affiliate.contractSignedAt).toLocaleDateString("pt-BR")}` : ""}`
          : "Pendente"}
      </span>
      {signed && affiliate.contractVersion && (
        <p className="text-[10px] text-gray-500 font-mono">v{affiliate.contractVersion}</p>
      )}
      <div className="flex flex-wrap gap-1.5">
        <button
          disabled={busy}
          onClick={() =>
            send({ signed: !signed })
          }
          className="text-[11px] text-gray-300 border border-[#1E2D50] rounded-lg px-2 py-1 hover:border-[#00F5D4] disabled:opacity-50"
        >
          {signed ? "Desmarcar" : "Marcar assinado"}
        </button>
        <button
          onClick={() => setEditing((v) => !v)}
          className="text-[11px] text-gray-300 border border-[#1E2D50] rounded-lg px-2 py-1 hover:border-[#00F5D4]"
        >
          Link de assinatura
        </button>
      </div>
      {editing && (
        <div className="space-y-1.5">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://link-do-provedor"
            className="w-full bg-[#0B132B] border border-[#1E2D50] rounded-lg px-2 py-1 text-[11px] text-white"
          />
          <button
            disabled={busy}
            onClick={() => send({ signUrl: url.trim() || null })}
            className="bg-[#00F5D4] text-[#0B132B] font-bold text-[11px] px-2.5 py-1 rounded-lg disabled:opacity-50"
          >
            Salvar link
          </button>
        </div>
      )}
      {error && <p className="text-[10px] text-red-400">{error}</p>}
    </div>
  );
};