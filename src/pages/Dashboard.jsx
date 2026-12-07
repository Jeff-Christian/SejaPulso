import React, { useState, useEffect, useCallback } from "react";
import {
  TrendingUp,
  DollarSign,
  Award,
  Upload,
  Clock,
  Search,
  FileText,
  Download,
} from "lucide-react";
import { Sidebar } from "../components/Sidebar";
import { HeaderAffiliate } from "../components/HeaderAffiliate";
import { LeadCard } from "../components/LeadCard";
import { MyLeadsTab } from "../components/MyLeadsTab";
import { FirstStepsChecklist } from "../components/FirstStepsChecklist";
import { PoolQueue } from "../components/PoolQueue";
import { ServiceCatalogTab } from "../components/ServiceCatalogTab";
import { ContractTab } from "../components/ContractTab";
import { IntegrationGuideTab } from "../components/IntegrationGuideTab";
import { getPackageByCode } from "../config/serviceCatalog";
import { apiRequest } from "../services/api";

export const DashboardPage = () => {
  const [activeTab, setActiveTab] = useState("overview");

  // Busca de CNPJ no Pool B2B
  const [searchCnpj, setSearchCnpj] = useState("");
  const [leadResult, setLeadResult] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  // Vendas reais enviadas para validação (Deals/Comissões)
  const [commissions, setCommissions] = useState([]);
  const [loadingSales, setLoadingSales] = useState(false);

  // Resumo real: tier, vendas do mês e saldos (vem de /leads/my-summary)
  const [summary, setSummary] = useState(null);

  // Contrato: avisa na Visão Geral enquanto não estiver assinado
  const [contract, setContract] = useState(null);
  useEffect(() => {
    apiRequest("/leads/my-contract", "GET").then(setContract).catch(() => setContract(null));
  }, [activeTab]);

  const isContractBlocked = Boolean(contract?.required && !contract?.signed);
  useEffect(() => {
    if (isContractBlocked && ["my-leads", "leads", "sales"].includes(activeTab)) {
      setActiveTab("contract");
    }
  }, [isContractBlocked, activeTab]);

  // Envio da NF (link) de uma comissão
  const [invoiceTarget, setInvoiceTarget] = useState(null);
  const [invoiceUrl, setInvoiceUrl] = useState("");
  const [invoiceError, setInvoiceError] = useState("");
  const [sendingInvoice, setSendingInvoice] = useState(false);

  // Lê as informações reais do usuário logado
  const [user] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  });

  // 🟢 1. Busca de vendas sem passar parâmetros extras de token
  const fetchMyDeals = useCallback(async () => {
    setLoadingSales(true);
    try {
      const data = await apiRequest("/leads/my-deals", "GET");
      setCommissions(data || []);
    } catch (err) {
      console.error("Erro ao buscar vendas:", err.message);
    } finally {
      setLoadingSales(false);
    }
  }, []);

  const fetchSummary = useCallback(async () => {
    try {
      setSummary(await apiRequest("/leads/my-summary", "GET"));
    } catch (err) {
      console.error("Erro ao buscar resumo:", err.message);
    }
  }, []);

  useEffect(() => {
    fetchMyDeals();
    fetchSummary();
  }, [activeTab, fetchMyDeals, fetchSummary]);

  // 🟢 2. Busca de CNPJ simplificada sem repassar token explicitamente
  const handleSearchCnpj = async (e) => {
    e.preventDefault();
    if (!searchCnpj.trim()) return;

    const cleanCnpj = searchCnpj.replace(/\D/g, "");
    if (cleanCnpj.length !== 14) {
      setSearchError("Digite um CNPJ válido com 14 dígitos.");
      return;
    }

    setSearching(true);
    setSearchError("");
    setLeadResult(null);

    try {
      // 🟢 Sem o 4º parâmetro extra de token
      const data = await apiRequest(`/leads/consult/${cleanCnpj}`, "GET");
      setLeadResult(data);
    } catch (err) {
      setSearchError(err.message || "Erro ao consultar CNPJ.");
    } finally {
      setSearching(false);
    }
  };

  const brl = (cents) =>
    ((cents || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "");

  const RATE_LABELS = { START: "Start", STANDARD: "Standard", PRO: "Pro", ENTERPRISE: "Enterprise" };

  const affiliateData = {
    tierName: summary?.tier?.name ? `Tier ${summary.tier.index} — ${summary.tier.name}` : "—",
    rates: summary?.tier?.rates || null,
    monthSales: summary?.month?.sales ?? 0,
    goalSales: summary?.month?.goalSales ?? null,
    goalTierName: summary?.month?.goalTierName ?? null,
    missing: summary?.month?.missing ?? 0,
    projectedTierName: summary?.month?.projectedTierName ?? "Bronze",
    totalSales: summary?.totalSales ?? 0,
    balanceAvailable: brl(summary?.balances?.availableCents),
    balancePending: brl(summary?.balances?.pendingCents),
    balancePaid: brl(summary?.balances?.paidCents),
    holdDays: summary?.holdDays ?? 7,
  };

  // Rótulos da venda e da comissão (estados vêm do webhook do Asaas)
  const DEAL_BADGE = {
    WAITING_PRICING_SLA: ["Em análise", "amber"],
    WAITING_FINANCIAL_VALIDATION: ["Em análise", "amber"],
    AWAITING_DEPOSIT: ["Aguardando sinal", "amber"],
    DEPOSIT_PAID: ["Sinal pago", "blue"],
    AWAITING_BALANCE: ["Aguardando saldo", "blue"],
    PAID_IN_FULL: ["Quitada", "green"],
    REFUNDED: ["Estornada", "red"],
    CANCELLED: ["Cancelada", "gray"],
  };
  const BADGE_CLASS = {
    amber: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    blue: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    green: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    red: "bg-red-500/10 text-red-400 border-red-500/20",
    gray: "bg-gray-500/10 text-gray-400 border-gray-500/20",
  };

  const commissionText = (c) => {
    switch (c.status) {
      case "HELD":
        return `Em prazo de desistência até ${fmtDate(c.releaseAt)}`;
      case "WAITING_INVOICE":
        return "Aguardando sua NF";
      case "INVOICE_SUBMITTED":
        return "NF em validação";
      case "APPROVED":
        return "Aprovada — PIX em breve";
      case "PAID":
        return `Paga em ${fmtDate(c.paidAt)}`;
      case "CANCELLED":
        return "Cancelada (estorno/desistência)";
      case "REVERSED":
        return "Estornada após o pagamento";
      default:
        return c.status;
    }
  };

  const handleSendInvoice = async () => {
    setSendingInvoice(true);
    setInvoiceError("");
    try {
      await apiRequest(`/leads/commissions/${invoiceTarget}/invoice`, "POST", { invoiceUrl });
      setInvoiceTarget(null);
      setInvoiceUrl("");
      await Promise.all([fetchMyDeals(), fetchSummary()]);
    } catch (err) {
      setInvoiceError(err.message || "Erro ao enviar a NF.");
    } finally {
      setSendingInvoice(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#0B132B] text-white font-sans selection:bg-[#00F5D4] selection:text-black">
      {/* 1. Sidebar */}
      <Sidebar activeTab={activeTab} onSelectTab={setActiveTab} contract={contract} />

      {/* 2. Área de Conteúdo Principal */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Cabeçalho */}
        <HeaderAffiliate />

        {/* Conteúdo Dinâmico por Aba */}
        <main className="p-6 space-y-8 flex-1 overflow-y-auto">
          {/* ================= TAB 1: VISÃO GERAL & KPIS ================= */}
          {activeTab === "overview" && (
            <div className="space-y-8">
              {contract && !contract.signed && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-center justify-between gap-4 flex-wrap">
                  <p className="text-sm text-amber-200">
                    {contract.required
                      ? "Seu contrato ainda não foi assinado. Até lá, não é possível reservar leads nem enviar vendas."
                      : "Seu contrato do programa ainda não foi assinado."}
                  </p>
                  <button
                    onClick={() => setActiveTab("contract")}
                    className="text-xs font-bold text-[#0B132B] bg-[#00F5D4] rounded-lg px-3 py-1.5"
                  >
                    Ver contrato
                  </button>
                </div>
              )}

              {/* Primeiros passos do consultor (some quando ele oculta) */}
              <FirstStepsChecklist onNavigate={setActiveTab} />

              {/* Card de Progresso de Tier */}
              <div className="bg-[#111D3A] border border-[#1E2D50] rounded-2xl p-6 md:p-8 space-y-6 shadow-xl">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <span className="text-xs font-mono text-[#00F5D4] uppercase tracking-wider">
                      Desempenho da Parceria
                    </span>
                    <h2 className="text-2xl font-black text-white mt-1">
                      Nível de Comissionamento Progressivo
                    </h2>
                    <p className="text-xs text-gray-400">
                      Cada sinal pago vale 1 venda. As vendas do mês definem seu nível no mês seguinte.
                    </p>
                  </div>
                  <div className="bg-[#0B132B] border border-[#1E2D50] px-4 py-3 rounded-xl flex items-center space-x-3">
                    <div className="p-2 bg-[#00F5D4]/10 rounded-lg text-[#00F5D4]">
                      <Award className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-mono text-gray-400">
                        Faixa Atual
                      </p>
                      <p className="text-sm font-bold text-white">
                        {affiliateData.tierName}{" "}
                        <span className="text-[#00F5D4] font-mono">
                          ({affiliateData.commissionRate})
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Percentual por faixa de venda no tier atual */}
                {affiliateData.rates && (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(affiliateData.rates).map(([band, rate]) => (
                      <span
                        key={band}
                        className="text-[11px] font-mono bg-[#0B132B] border border-[#1E2D50] rounded-lg px-3 py-1.5 text-gray-300"
                      >
                        {RATE_LABELS[band]}: <strong className="text-[#00F5D4]">{rate}%</strong>
                      </span>
                    ))}
                  </div>
                )}

                {/* Barra de Progresso: vendas deste mês definem o tier do mês que vem */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-gray-400">
                      Vendas do Mês (sinais pagos):{" "}
                      <strong className="text-white">{affiliateData.monthSales}</strong>
                    </span>
                    <span className="text-[#00F5D4]">
                      {affiliateData.goalTierName
                        ? `Faltam ${affiliateData.missing} para ser ${affiliateData.goalTierName} no próximo mês`
                        : "Nível máximo garantido para o próximo mês"}
                    </span>
                  </div>
                  <div className="w-full h-3 bg-[#0B132B] rounded-full border border-[#1E2D50] overflow-hidden p-0.5">
                    <div
                      className="h-full bg-gradient-to-r from-[#00F5D4] to-[#0EA5E9] rounded-full transition-all duration-500"
                      style={{
                        width: `${
                          affiliateData.goalSales
                            ? Math.min(100, (affiliateData.monthSales / affiliateData.goalSales) * 100)
                            : 100
                        }%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-gray-500">
                    Seu nível vale pelo mês seguinte ao das vendas. No ritmo atual, você começa o próximo mês como{" "}
                    {affiliateData.projectedTierName}.
                  </p>
                </div>
              </div>

              {/* Cards de Métricas */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-[#111D3A] border border-[#1E2D50] p-6 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between text-gray-400">
                    <span className="text-xs font-mono uppercase">
                      Saldo Liberado (PIX)
                    </span>
                    <DollarSign className="w-4 h-4 text-[#00F5D4]" />
                  </div>
                  <p className="text-3xl font-black text-[#00F5D4] font-mono">
                    {affiliateData.balanceAvailable}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    Aprovado: prazo de desistência encerrado e NF validada. Pago por PIX.
                  </p>
                </div>

                <div className="bg-[#111D3A] border border-[#1E2D50] p-6 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between text-gray-400">
                    <span className="text-xs font-mono uppercase">
                      Saldo Pendente
                    </span>
                    <Clock className="w-4 h-4 text-amber-400" />
                  </div>
                  <p className="text-3xl font-black text-white font-mono">
                    {affiliateData.balancePending}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    {`Em prazo de desistência (${affiliateData.holdDays} dias) ou aguardando NF. Já pago: ${affiliateData.balancePaid}.`}
                  </p>
                </div>

                <div className="bg-[#111D3A] border border-[#1E2D50] p-6 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between text-gray-400">
                    <span className="text-xs font-mono uppercase">
                      Vendas Fechadas
                    </span>
                    <TrendingUp className="w-4 h-4 text-emerald-400" />
                  </div>
                  <p className="text-3xl font-black text-white font-mono">
                    {affiliateData.totalSales} vendas
                  </p>
                  <p className="text-[11px] text-gray-400">
                    Total de sinais pagos (estornos não contam).
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 2: MEUS AGENDAMENTOS (MY-LEADS) ================= */}
          {activeTab === "my-leads" && <MyLeadsTab />}

          {/* ================= TAB 3: POOL DE LEADS B2B ================= */}
          {activeTab === "leads" && (
          <div className="space-y-8">
            <PoolQueue onGoToMyLeads={() => setActiveTab("my-leads")} />

            <div className="bg-[#111D3A] border border-[#1E2D50] rounded-2xl p-6 space-y-6">
              <div>
                <h2 className="text-xl font-bold text-white">
                  Verificação de CNPJ Ativo & Reserva de Leads (Pool)
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  Consulte a paternidade ou reserve CNPJs ativas da base central
                  sem conflito de canal.
                </p>
              </div>

              <form
                onSubmit={handleSearchCnpj}
                className="bg-[#0B132B] border border-[#1E2D50] p-4 rounded-xl flex flex-col md:flex-row gap-3"
              >
                <div className="flex-1 relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-3 text-gray-500" />
                  <input
                    type="text"
                    value={searchCnpj}
                    onChange={(e) => setSearchCnpj(e.target.value)}
                    placeholder="Digite o CNPJ da empresa para consultar..."
                    className="w-full bg-[#111D3A] border border-[#1E2D50] rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-[#00F5D4]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching}
                  className="bg-[#00F5D4] text-[#0B132B] px-5 py-2 rounded-xl text-xs font-bold hover:opacity-90 transition shrink-0 disabled:opacity-50"
                >
                  {searching ? "Consultando..." : "Consultar Paternidade"}
                </button>
              </form>

              {searchError && (
                <div className="p-4 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl text-xs">
                  {searchError}
                </div>
              )}

              {leadResult && (
                <div className="pt-2">
                  <LeadCard
                    key={leadResult.cnpj}
                    leadData={leadResult}
                    onLeadClaimed={() => {
                      setLeadResult(null);
                      setSearchCnpj("");
                    }}
                  />
                </div>
              )}
            </div>
          </div>
          )}

          {/* ================= TAB 4: VENDAS & NOTAS FISCAIS ================= */}
          {activeTab === "sales" && (
            <div className="bg-[#111D3A] border border-[#1E2D50] rounded-2xl p-6 space-y-6 font-sans">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Minhas Comissões, Vendas & Saques
                </h2>
                <p className="text-xs text-gray-400">
                  A comissão é gerada a cada pagamento do cliente (sinal e saldo) e liberada após o
                  prazo de desistência de {affiliateData.holdDays} dias. Depois, envie o link da sua
                  Nota Fiscal para receber por PIX.
                </p>
              </div>

              {invoiceTarget && (
                <div className="bg-[#0B132B] border border-[#00F5D4]/30 rounded-xl p-4 space-y-3">
                  <p className="text-xs text-white font-bold">Enviar Nota Fiscal</p>
                  <input
                    type="url"
                    value={invoiceUrl}
                    onChange={(e) => setInvoiceUrl(e.target.value)}
                    placeholder="https://link-da-sua-nota-fiscal"
                    className="w-full bg-[#111D3A] border border-[#1E2D50] rounded-xl px-4 py-2 text-xs text-white focus:outline-none focus:border-[#00F5D4]"
                  />
                  {invoiceError && <p className="text-xs text-red-400">{invoiceError}</p>}
                  <div className="flex gap-2">
                    <button
                      onClick={handleSendInvoice}
                      disabled={sendingInvoice || !invoiceUrl.trim()}
                      className="bg-[#00F5D4] text-[#0B132B] px-4 py-1.5 rounded-lg text-xs font-bold disabled:opacity-50"
                    >
                      {sendingInvoice ? "Enviando..." : "Enviar NF"}
                    </button>
                    <button
                      onClick={() => {
                        setInvoiceTarget(null);
                        setInvoiceUrl("");
                        setInvoiceError("");
                      }}
                      className="text-xs text-gray-400 px-3"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E2D50] text-[11px] font-mono text-gray-400 uppercase">
                      <th className="py-3 px-4">Cliente / Empresa</th>
                      <th className="py-3 px-4">Pacote / Serviço</th>
                      <th className="py-3 px-4">Valor Negociado</th>
                      <th className="py-3 px-4">Status da Venda</th>
                      <th className="py-3 px-4">Comissões</th>
                      <th className="py-3 px-4 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2D50] text-xs">
                    {loadingSales ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-gray-400 font-mono">
                          Carregando histórico de vendas...
                        </td>
                      </tr>
                    ) : commissions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-gray-500 font-mono">
                          Nenhuma venda registrada ou em análise para este consultor.
                        </td>
                      </tr>
                    ) : (
                      commissions.map((item) => {
                        const company = item.lead?.companyName || item.companyName || "Empresa Registrada";
                        const cnpj = item.lead?.cnpj || item.cnpj || "Não informado";
                        const [badgeText, badgeColor] = DEAL_BADGE[item.status] || [item.status, "gray"];
                        const comms = [...(item.commissions || [])].sort((x) =>
                          x.kind === "DEPOSIT" ? -1 : 1,
                        );
                        const needsInvoice = comms.filter((c) => c.status === "WAITING_INVOICE");

                        return (
                          <tr key={item.id} className="hover:bg-[#0B132B]/50 transition-colors align-top">
                            <td className="py-4 px-4">
                              <p className="font-bold text-white">{company}</p>
                              <p className="text-[10px] text-gray-400 font-mono">CNPJ: {cnpj}</p>
                            </td>
                            <td className="py-4 px-4 font-mono text-[#00F5D4]">
                              {getPackageByCode(item.selectedPackage)?.name || item.selectedPackage || "Serviço B2B"}
                            </td>
                            <td className="py-4 px-4 font-mono text-gray-300">
                              {item.finalValue || item.dealValue || "R$ 0,00"}
                            </td>
                            <td className="py-4 px-4">
                              <span
                                className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] border font-bold ${BADGE_CLASS[badgeColor]}`}
                              >
                                <span>{badgeText}</span>
                              </span>
                            </td>
                            <td className="py-4 px-4 space-y-1.5">
                              {comms.length === 0 ? (
                                <span className="text-[11px] text-gray-500 font-mono">
                                  Gerada quando o cliente pagar
                                </span>
                              ) : (
                                comms.map((c) => (
                                  <div key={c.id} className="text-[11px]">
                                    <span className="text-gray-400 font-mono">
                                      {c.kind === "BALANCE" ? "Saldo" : "Sinal"}:{" "}
                                    </span>
                                    <strong className="text-white font-mono">{brl(c.amountCents)}</strong>{" "}
                                    <span className="text-gray-500">({c.appliedRate}%)</span>
                                    <div className="text-[10px] text-gray-400">{commissionText(c)}</div>
                                  </div>
                                ))
                              )}
                            </td>
                            <td className="py-4 px-4 text-right">
                              {needsInvoice.length > 0 ? (
                                <button
                                  onClick={() => {
                                    setInvoiceTarget(needsInvoice[0].id);
                                    setInvoiceUrl("");
                                    setInvoiceError("");
                                  }}
                                  className="inline-flex items-center space-x-1.5 bg-[#00F5D4] hover:bg-[#00d6b9] text-[#0B132B] font-bold px-3 py-1.5 rounded-lg text-xs transition-colors"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Enviar NF</span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-gray-500 font-mono">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= TAB 5: CARDÁPIO DE SERVIÇOS ================= */}
          {activeTab === "pricing" && <ServiceCatalogTab />}

          {/* ================= GUIA DE INTEGRAÇÃO E CONTRATO ================= */}
          {activeTab === "guide" && <IntegrationGuideTab />}
          {activeTab === "contract" && <ContractTab />}

          {/* ================= TAB 6: MATERIAIS DE APOIO ================= */}
          {activeTab === "materials" && (
            <div className="bg-[#111D3A] border border-[#1E2D50] rounded-2xl p-6 space-y-6">
              <h2 className="text-xl font-bold text-white">
                Materiais de Apoio & Kit de Vendas
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#0B132B] border border-[#1E2D50] p-4 rounded-xl flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <FileText className="w-8 h-8 text-red-400" />
                    <div>
                      <h4 className="font-bold text-xs text-white">
                        Book de Portfólio Conceitual 2026.pdf
                      </h4>
                      <p className="text-[10px] text-gray-400">
                        Cases conceituais e projetos de referência.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => alert("Download iniciado!")}
                    className="text-xs font-bold text-[#00F5D4] flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> Baixar
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};