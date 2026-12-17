import React, { useState } from "react";
import { Receipt, TrendingUp, ArrowUpCircle, ArrowDownCircle, Landmark, Scale, Zap } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { BORDER, BORDER_SOFT, COUPLE, EXPENSE, INCOME, INK, MUTED, MUTED_PANEL, PANEL, SURFACE, profileColor } from "../theme";
import { Money, SectionTitle, Card, EmptyState, Dot, PromptDialog } from "../components/ui";
import { fmtCurrency, fmtDate, fmtMonthLabel, parseDecimal } from "../lib/format";
import { transactionAffectsBalance } from "../lib/transactions";
import { getInvestmentSummary } from "../lib/investments";
import { addMoney, sumMoney } from "../lib/money";
import SpendSplit from "../components/SpendSplit";

export default function Dashboard({ data, month, profileFilter, profileName, setTab, setModal, setData, showToast }) {
  // Futuramente, o conteúdo de Salmos/reflexão do casal será integrado nesta Visão Geral, sem criar uma nova aba.
  const monthTx = (data.transactions || []).filter((t) => t.date && t.date.startsWith(month) && (profileFilter === "all" ? (t.profileKey === "p1" || t.profileKey === "p2") : t.profileKey === profileFilter));
  const realizedMonthTx = monthTx.filter(transactionAffectsBalance);
  const income = sumMoney(realizedMonthTx.filter((t) => t.direction === "in").map((t) => t.amount));
  const expense = sumMoney(realizedMonthTx.filter((t) => t.direction === "out").map((t) => t.amount));
  const monthNet = sumMoney([income, -expense]);

  const initialBalances = { p1: 0, p2: 0, p3: 0, ...(data.initialBalances || {}) };
  const getCumulativeForProfile = (pkey) => {
    const allUp = (data.transactions || []).filter((t) => t.date && t.date <= `${month}-31` && t.profileKey === pkey && transactionAffectsBalance(t));
    const inc = sumMoney(allUp.filter((t) => t.direction === "in").map((t) => t.amount));
    const exp = sumMoney(allUp.filter((t) => t.direction === "out").map((t) => t.amount));
    return sumMoney([initialBalances[pkey], inc, -exp]);
  };

  const realBalance = profileFilter === "all" 
    ? sumMoney((data.profiles || []).filter((p) => p.key === "p1" || p.key === "p2").map((p) => getCumulativeForProfile(p.key)))
    : getCumulativeForProfile(profileFilter);

  const [editingBalance, setEditingBalance] = useState(false);
  const handleEditInitialBalance = () => {
    if (profileFilter === "all") {
      showToast("Selecione um perfil específico para alterar a base inicial.");
      return;
    }
    setEditingBalance(true);
  };
  const confirmInitialBalance = (value) => {
    const num = parseDecimal(value);
    if (num === null) {
      showToast("Valor inválido");
      return;
    }
    setData((prev) => ({
      ...prev,
      initialBalances: { ...(prev.initialBalances || {}), [profileFilter]: num }
    }));
    setEditingBalance(false);
    showToast("Base inicial atualizada com sucesso!");
  };

  const catMap = {}; realizedMonthTx.filter((t) => t.direction === "out").forEach((t) => { catMap[t.category] = addMoney(catMap[t.category] || 0, t.amount); });
  const pieData = Object.entries(catMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  const PIE_COLORS = ["#A6432E", "#6B3FCA", "#3B5A73", "#3F7D5C", "#7A7A6F", "#8C5B3F", "#5C4B7A", "#6B7A3F"];

  const splitByProfile = (data.profiles || []).filter((p) => p.key === "p1" || p.key === "p2").map((p) => {
    const tx = (data.transactions || []).filter((t) => t.date && t.date.startsWith(month) && t.profileKey === p.key && transactionAffectsBalance(t));
    return { key: p.key, name: p.name, receitas: sumMoney(tx.filter((t) => t.direction === "in").map((t) => t.amount)), despesas: sumMoney(tx.filter((t) => t.direction === "out").map((t) => t.amount)) };
  });
  const totalIncomeAll = sumMoney(splitByProfile.map((p) => p.receitas)); const totalExpenseAll = sumMoney(splitByProfile.map((p) => p.despesas));

  const investmentSummary = getInvestmentSummary(data, profileFilter);
  const investmentDistribution = profileFilter === "all"
    ? (data.profiles || [])
        .filter((p) => p.key === "p1" || p.key === "p2")
        .map((p) => {
          const summary = getInvestmentSummary(data, p.key);
          return {
            key: p.key,
            name: p.name,
            color: profileColor(data, p.key),
            market: summary.market,
            percentage: investmentSummary.market > 0 ? (summary.market / investmentSummary.market) * 100 : 0,
          };
        })
    : [];

  const bankMap = {}; realizedMonthTx.forEach((t) => { const b = t.bank || "Carteira"; bankMap[b] = addMoney(bankMap[b] || 0, t.direction === "in" ? Number(t.amount) : -Number(t.amount)); });
  const bankRows = Object.entries(bankMap).filter(([_, v]) => v !== 0).sort((a, b) => b[1] - a[1]);
  const recentTx = monthTx.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);

  return (
    <div>
      <SectionTitle subtitle={profileFilter === "all" ? "Visão combinada e consolidada do casal" : `Visão detalhada de ${profileName(profileFilter)}`}>Visão Geral de {fmtMonthLabel(month)}</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col gap-6">
          <Card className="p-7 mb-6 relative overflow-hidden shadow-md" style={{ borderLeft: `6px solid ${COUPLE}` }}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2" style={{ color: MUTED }}>
                <Zap size={18} style={{ color: COUPLE }} />
                <span className="text-sm font-bold uppercase tracking-wider">Saldo Real Acumulado</span>
              </div>
              <button onClick={handleEditInitialBalance} className="text-xs font-bold underline cursor-pointer hover:opacity-80 transition-opacity" style={{ color: COUPLE }}>
                {profileFilter === "all" ? "Ajustar por perfil" : "Ajustar base inicial"}
              </button>
            </div>
            <div className="text-4xl md:text-5xl font-black mb-3 tracking-tight"><Money value={realBalance} tone={realBalance >= 0 ? "income" : "expense"} /></div>
            <p className="text-sm font-semibold" style={{ color: MUTED }}>Balanço em {fmtMonthLabel(month)}: <Money value={monthNet} tone={monthNet >= 0 ? "income" : "expense"} /> <span className="opacity-75">({fmtCurrency(income)} rec − {fmtCurrency(expense)} desp)</span></p>
          </Card>
          <div className="grid grid-cols-2 gap-5 mb-6">
            <Card className="p-6"><div className="flex items-center gap-2 mb-2" style={{ color: MUTED }}><ArrowUpCircle size={18} style={{ color: INCOME }} /><span className="text-xs font-bold uppercase tracking-wider">Receitas</span></div><div className="text-2xl font-black"><Money value={income} tone="income" /></div></Card>
            <Card className="p-6"><div className="flex items-center gap-2 mb-2" style={{ color: MUTED }}><ArrowDownCircle size={18} style={{ color: EXPENSE }} /><span className="text-xs font-bold uppercase tracking-wider">Despesas</span></div><div className="text-2xl font-black"><Money value={expense} tone="expense" /></div></Card>
          </div>
          {profileFilter === "all" && (
            <SpendSplit rows={splitByProfile.map((p) => ({ key: p.key, name: p.name, color: profileColor(data, p.key), value: p.despesas }))} />
          )}
          {bankRows.length > 0 && (
            <Card className="p-6 mb-6">
              <div className="flex items-center gap-2 mb-4" style={{ color: MUTED }}><Landmark size={18} style={{ color: COUPLE }} /><span className="text-sm font-bold uppercase tracking-wider" style={{ color: INK }}>Movimento do mês por conta</span></div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{bankRows.map(([b, v]) => (<div key={b} className="p-4 rounded-xl border shadow-sm" style={{ backgroundColor: PANEL, borderColor: BORDER_SOFT }}><p className="text-xs font-semibold truncate mb-1" style={{ color: MUTED }}>{b}</p><p className="text-sm font-bold"><Money value={v} tone={v >= 0 ? "income" : "expense"} /></p></div>))}</div>
            </Card>
          )}
                    {profileFilter !== "p3" && (
            <Card
              className="p-6 mb-6 cursor-pointer hover:shadow-md transition-all"
              onClick={() => setTab("investments")}
              title={profileFilter === "all" ? "Abrir Investimentos do Casal" : `Abrir Investimentos de ${profileName(profileFilter)}`}
              style={{ borderLeft: `5px solid ${profileFilter === "all" ? COUPLE : profileColor(data, profileFilter)}` }}
            >
              <div className="flex items-start justify-between gap-5 mb-5">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${profileFilter === "all" ? COUPLE : profileColor(data, profileFilter)}18`, color: profileFilter === "all" ? COUPLE : profileColor(data, profileFilter) }}>
                    <TrendingUp size={19} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm sm:text-base font-black uppercase tracking-wider leading-tight" style={{ color: INK }}>
                      {profileFilter === "all" ? "Patrimônio Investido do Casal" : `Investimentos de ${profileName(profileFilter)}`}
                    </p>
                    <p className="text-xs font-semibold mt-1" style={{ color: MUTED }}>Resumo patrimonial</p>
                  </div>
                </div>
                <span className="text-xs font-bold shrink-0 pt-1 whitespace-nowrap" style={{ color: profileFilter === "all" ? COUPLE : profileColor(data, profileFilter) }}>Ver investimentos →</span>
              </div>

              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                <div className="p-3.5 rounded-xl" style={{ backgroundColor: PANEL }}>
                  <p className="text-xs font-black uppercase tracking-wider mb-1" style={{ color: MUTED }}>Investido</p>
                  <p className="text-base sm:text-xl font-black whitespace-nowrap"><Money value={investmentSummary.invested} /></p>
                </div>
                <div className="p-3.5 rounded-xl" style={{ backgroundColor: PANEL }}>
                  <p className="text-xs font-black uppercase tracking-wider mb-1" style={{ color: MUTED }}>Atual</p>
                  <p className="text-base sm:text-xl font-black whitespace-nowrap"><Money value={investmentSummary.market} /></p>
                </div>
                <div className="p-3.5 rounded-xl" style={{ backgroundColor: PANEL }}>
                  <p className="text-xs font-black uppercase tracking-wider mb-1" style={{ color: investmentSummary.gain > 0 ? INCOME : investmentSummary.gain < 0 ? EXPENSE : MUTED }}>
                    Resultado {investmentSummary.gain > 0 ? "positivo" : investmentSummary.gain < 0 ? "negativo" : "neutro"}
                  </p>
                  <p className="text-base sm:text-xl font-black whitespace-nowrap"><Money value={investmentSummary.gain} tone={investmentSummary.gain >= 0 ? "income" : "expense"} /></p>
                  <p className="text-xs font-bold mt-0.5" style={{ color: investmentSummary.gain >= 0 ? INCOME : EXPENSE }}>{investmentSummary.gain >= 0 ? "+" : ""}{investmentSummary.gainPct.toFixed(1)}%</p>
                </div>
                <div className="p-3.5 rounded-xl" style={{ backgroundColor: PANEL }}>
                  <p className="text-xs font-black uppercase tracking-wider mb-1" style={{ color: MUTED }}>Ativos</p>
                  <p className="text-base sm:text-xl font-black whitespace-nowrap" style={{ color: INK }}>{investmentSummary.count}</p>
                </div>
              </div>

              {profileFilter === "all" && (
                <div className="mt-5 pt-4 border-t" style={{ borderColor: BORDER }}>
                  <div className="flex items-center justify-between mb-2.5">
                    <p className="text-xs font-black uppercase tracking-wider" style={{ color: MUTED }}>Distribuição</p>
                    <p className="text-xs font-semibold" style={{ color: MUTED }}>por valor atual</p>
                  </div>
                  <div className="space-y-2.5">
                    {investmentDistribution.map((p) => (
                      <div key={p.key}>
                        <div className="flex items-center justify-between gap-3 text-xs font-bold mb-1">
                          <span className="flex items-center gap-2 min-w-0" style={{ color: INK }}><Dot color={p.color} />{p.name}</span>
                          <span className="shrink-0 money-value" style={{ color: MUTED }}>{fmtCurrency(p.market)} · {p.percentage.toFixed(0)}%</span>
                        </div>
                        <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: MUTED_PANEL }}>
                          <div className="h-full rounded-full" style={{ width: `${Math.min(100, p.percentage)}%`, backgroundColor: p.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          )}
          {pieData.length > 0 && (
            <Card className="p-6 mb-6">
              <p className="text-sm font-bold uppercase tracking-wider mb-4" style={{ color: MUTED }}>Despesas por Categoria</p>
              <div className="money-value" style={{ height: 240 }}><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={pieData} dataKey="value" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={3}>{pieData.map((e, i) => <Cell key={e.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}</Pie><Tooltip formatter={(v) => fmtCurrency(v)} contentStyle={{ borderRadius: 12, border: 'none', backgroundColor: SURFACE, color: INK }} /></PieChart></ResponsiveContainer></div>
              <div className="flex flex-wrap gap-x-5 gap-y-2.5 mt-6 justify-center">{pieData.slice(0, 6).map((c, i) => (<div key={c.name} className="flex items-center gap-2 text-xs font-semibold" style={{ color: MUTED }}><span className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />{c.name}</div>))}</div>
            </Card>
          )}
          <div>
            <div className="mb-4 flex items-center justify-between"><p className="text-base font-bold">Últimos Lançamentos</p><button onClick={() => setTab("transactions")} className="text-sm font-bold cursor-pointer hover:opacity-80 transition-opacity" style={{ color: COUPLE }}>Ver todos</button></div>
            {recentTx.length === 0 ? <Card className="p-8"><EmptyState icon={Receipt} title="Nenhum lançamento" /></Card> : <Card>{recentTx.map((t, i) => (<div key={t.id} className="flex items-center justify-between px-6 py-4 hover:bg-black/5 transition-colors cursor-pointer" onClick={() => { if (!t.isCardStatement) setModal({ type: "transaction", item: t }); }} style={{ borderTop: i > 0 ? `1px solid ${BORDER}` : "none" }}><div><p className="text-sm font-bold mb-1">{t.description}</p><p className="text-xs font-semibold" style={{ color: MUTED }}>{t.category} · {fmtDate(t.date)} · <Dot color={profileColor(data, t.profileKey)} />{profileName(t.profileKey)}</p></div><span className="text-base font-black"><Money value={t.amount} tone={t.direction === "in" ? "income" : "expense"} /></span></div>))}</Card>}
          </div>
        </div>
        <div className="lg:col-span-1 flex flex-col gap-6">
          {profileFilter === "all" && (data.profiles || []).length > 1 && (
            <Card className="p-6 mb-6">
              <div className="flex items-center gap-2 mb-4" style={{ color: MUTED }}><Scale size={18} style={{ color: COUPLE }} /><span className="text-sm font-bold uppercase tracking-wider" style={{ color: INK }}>Divisão do Casal</span></div>
              <div className="money-value" style={{ height: 190 }}><ResponsiveContainer width="100%" height="100%"><BarChart data={splitByProfile} margin={{ left: -18, right: 8 }}><CartesianGrid strokeDasharray="3 3" stroke={BORDER} vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 12, fill: MUTED, fontWeight: 700 }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} width={50} /><Tooltip formatter={(v) => fmtCurrency(v)} contentStyle={{ borderRadius: 12, border: 'none', backgroundColor: SURFACE, color: INK }} /><Bar dataKey="receitas" fill={INCOME} radius={[6, 6, 0, 0]} /><Bar dataKey="despesas" fill={EXPENSE} radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
              <div className="flex justify-between text-xs mt-4 font-semibold bg-black/5 p-3 rounded-xl" style={{ color: MUTED }}>{splitByProfile.map((p) => (<span key={p.name} className="flex flex-col items-center flex-1 text-center"><span className="font-black text-sm mb-1" style={{ color: INK }}>{p.name}</span><span>{totalIncomeAll > 0 ? ((p.receitas / totalIncomeAll) * 100).toFixed(0) : 0}% da renda</span><span>{totalExpenseAll > 0 ? ((p.despesas / totalExpenseAll) * 100).toFixed(0) : 0}% dos gastos</span></span>))}</div>
            </Card>
          )}
        </div>
      </div>
      {editingBalance && (
        <PromptDialog
          title={`Base inicial de ${profileName(profileFilter)}`}
          label="Saldo inicial acumulado (R$)"
          initialValue={initialBalances[profileFilter] || 0}
          onConfirm={confirmInitialBalance}
          onClose={() => setEditingBalance(false)}
        />
      )}
    </div>
  );
}
