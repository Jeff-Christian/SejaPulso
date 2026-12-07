import React, { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { apiRequest } from "../services/api";
import { buildGuide } from "../config/integrationGuide";

const Block = ({ b }) => {
  switch (b.type) {
    case "p":
      return <p className="text-sm text-gray-300 leading-relaxed">{b.text}</p>;
    case "ul":
      return (
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-300">
          {b.items.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol className="list-decimal pl-5 space-y-1.5 text-sm text-gray-300">
          {b.items.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ol>
      );
    case "note":
      return (
        <div className="bg-[#00F5D4]/5 border border-[#00F5D4]/20 rounded-xl p-4 text-sm text-gray-200">{b.text}</div>
      );
    case "table":
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#1E2D50] text-gray-400 font-mono uppercase text-[10px]">
                {b.head.map((h) => (
                  <th key={h} className="py-2 px-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2D50]">
              {b.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j} className={`py-2 px-3 ${j === 0 ? "font-bold text-white" : "text-gray-300"}`}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "faq":
      return (
        <div className="space-y-2">
          {b.items.map((f, i) => (
            <details key={i} className="bg-[#0B132B] border border-[#1E2D50] rounded-xl px-4 py-3 group">
              <summary className="cursor-pointer text-sm font-semibold text-white list-none">{f.q}</summary>
              <p className="text-sm text-gray-300 mt-2 leading-relaxed">{f.a}</p>
            </details>
          ))}
        </div>
      );
    default:
      return null;
  }
};

export const IntegrationGuideTab = () => {
  const [summary, setSummary] = useState(null);

  // Percentuais e prazo vêm do sistema, para o guia nunca divergir das regras reais
  useEffect(() => {
    apiRequest("/leads/my-contract", "GET")
      .then((c) => setSummary(c?.summary || null))
      .catch(() => setSummary(null));
  }, []);

  const guide = useMemo(
    () => buildGuide({ rates: summary?.rates, holdDays: summary?.holdDays ?? 7 }),
    [summary],
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6">
      <nav className="lg:sticky lg:top-4 self-start bg-[#111D3A] border border-[#1E2D50] rounded-2xl p-4 space-y-1 text-xs">
        <p className="text-[10px] font-mono uppercase text-gray-400 mb-2">Neste guia</p>
        {guide.sections.map((s) => (
          <a key={s.id} href={`#guia-${s.id}`} className="block text-gray-300 hover:text-[#00F5D4] py-1">
            {s.title}
          </a>
        ))}
      </nav>

      <div className="space-y-6 min-w-0">
        <header className="bg-[#111D3A] border border-[#1E2D50] rounded-2xl p-6 space-y-3">
          <p className="text-xs font-mono text-[#00F5D4] uppercase tracking-wider">{guide.subtitle}</p>
          <h2 className="text-2xl font-black text-white">{guide.title}</h2>
          <p className="text-xs text-gray-400">{guide.disclaimer}</p>
          <a
            href="/guia-consultor-pulso.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B132B] bg-[#00F5D4] rounded-lg px-3 py-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Baixar em PDF
          </a>
        </header>

        {guide.sections.map((s) => (
          <section
            key={s.id}
            id={`guia-${s.id}`}
            className="bg-[#111D3A] border border-[#1E2D50] rounded-2xl p-6 space-y-4 scroll-mt-4"
          >
            <h3 className="text-lg font-bold text-white">{s.title}</h3>
            {s.blocks.map((b, i) => (
              <Block key={i} b={b} />
            ))}
          </section>
        ))}
      </div>
    </div>
  );
};