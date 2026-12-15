import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, LineChart, Line } from "recharts";
import { ALERT_BORDER, BORDER, COUPLE, EXPENSE, INCOME, INK, MUTED, MUTED_PANEL, SURFACE } from "../theme";
import { Money, SectionTitle, Card, Btn, ConfirmDialog } from "../components/ui";
import { currentMonthStr } from "../lib/dates";
import { fmtCurrency, fmtMonthLabel } from "../lib/format";
import { getInvestmentSummary, recordNetWorthSnapshot, netWorthSeries } from "../lib/investments";

export default function InvestmentsTab({ data, profileFilter, profileName, setModal, removeItem, updateItem, showToast, setData }) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const { items, invested, market, gain, gainPct } = getInvestmentSummary(data, profileFilter);
  const history = netWorthSeries(data.netWorthHistory, profileFilter);
  const handleRecordSnapshot = () => {
    setData((prev) => ({ ...prev, netWorthHistory: recordNetWorthSnapshot(prev, currentMonthStr()) }));
    showToast("Evolução registrada");
  };
  return (
    <div>
      <div className="flex items-center justify-between mb-6"><SectionTitle subtitle="Patrimônio investido e Caixinhas">Investimentos</SectionTitle><div className="flex gap-3"><Btn variant="ghost" onClick={handleRecordSnapshot}>Registrar histórico</Btn><Btn variant="couple" onClick={() => setModal({ type: "investment" })}><Plus size={16} /> Novo Ativo</Btn></div></div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-5 mb-6"><Card className="p-6"><p className="text-xs font-bold uppercase mb-2" style={{ color: MUTED }}>Investido</p><p className="text-2xl font-black"><Money value={invested} /></p></Card><Card className="p-6"><p className="text-xs font-bold uppercase mb-2" style={{ color: MUTED }}>Mercado</p><p className="text-2xl font-black"><Money value={market} /></p></Card><Card className="p-6 col-span-2 md:col-span-1"><p className="text-xs font-bold uppercase mb-2" style={{ color: MUTED }}>Resultado</p><p className="text-2xl font-black"><Money value={gain} tone={gain >= 0 ? "income" : "expense"} /> <span className="text-sm">({gainPct.toFixed(1)}%)</span></p></Card></div>
      {history.length > 0 && (
        <Card className="p-6 mb-8"><div className="money-value" style={{ height: 220 }}><ResponsiveContainer width="100%" height="100%"><LineChart data={history} margin={{ left: -10, right: 10, top: 10 }}><CartesianGrid strokeDasharray="3 3" stroke={BORDER} vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 11, fill: MUTED }} tickFormatter={fmtMonthLabel} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} width={55} /><Tooltip formatter={(v) => fmtCurrency(v)} labelFormatter={fmtMonthLabel} contentStyle={{ borderRadius: 12, border: 'none', backgroundColor: SURFACE, color: INK }} /><Line type="monotone" dataKey="total" stroke={COUPLE} strokeWidth={3} /></LineChart></ResponsiveContainer></div></Card>
      )}
      <Card>
        {items.map((inv, i) => {
          const g = Number(inv.marketValue) - Number(inv.investedAmount);
          return (
            <div key={inv.id} className="flex items-center gap-4 px-6 py-4.5 cursor-pointer hover:bg-black/5 transition-colors" onClick={() => setModal({ type: "investment", item: inv })} style={{ borderTop: i > 0 ? `1px solid ${BORDER}` : "none" }}>
              <div className="flex-1 min-w-0"><p className="text-sm font-bold">{inv.description}</p><p className="text-xs" style={{ color: MUTED }}>{inv.category} · {inv.institution}</p></div>
              <div className="text-right"><div className="text-base font-black"><Money value={inv.marketValue} /></div><div className="text-xs font-bold" style={{ color: g >= 0 ? INCOME : EXPENSE }}>{g >= 0 ? "+" : ""}{fmtCurrency(g)}</div></div>
              <button aria-label={`Excluir ativo ${inv.description}`} className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/5 cursor-pointer shrink-0" onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(inv.id); }} style={{ color: EXPENSE }}><Trash2 size={16} /></button>
            </div>
          );
        })}
      </Card>
      {((profileFilter === "all") || profileFilter === "p1" || profileFilter === "p2") && <GoalsSection data={data} profileFilter={profileFilter} profileName={profileName} setModal={setModal} removeItem={removeItem} updateItem={updateItem} showToast={showToast} />}
      {confirmDeleteId && <ConfirmDialog title="Excluir?" message="Apagar ativo?" onConfirm={() => { removeItem("investments", confirmDeleteId); setConfirmDeleteId(null); showToast("Excluído"); }} onClose={() => setConfirmDeleteId(null)} />}
    </div>
  );
}

function GoalsSection({ data, profileFilter, profileName, setModal, removeItem, updateItem, showToast }) {
  const [confirmDeleteGoalId, setConfirmDeleteGoalId] = useState(null);
  const items = (data.goals || []).filter((g) => profileFilter === "all" ? (g.profileKey === "p1" || g.profileKey === "p2") : g.profileKey === profileFilter);
  return (
    <div className="pt-8 mt-8 border-t-2 border-dashed" style={{ borderColor: BORDER }}>
      <div className="flex items-center justify-between mb-6"><h3 className="text-xl font-bold">Caixinhas de Objetivos</h3><Btn variant="couple" onClick={() => setModal({ type: "goal" })}><Plus size={16} /> Nova</Btn></div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {items.map((g) => {
          const pct = Math.min(100, (Number(g.currentAmount) / Math.max(1, Number(g.targetAmount))) * 100);
          return (
            <Card key={g.id} className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex justify-between mb-2"><p className="font-bold cursor-pointer" onClick={() => setModal({ type: "goal", item: g })}>{g.name}</p><button aria-label={`Excluir meta ${g.name}`} className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/5 cursor-pointer shrink-0" onClick={() => setConfirmDeleteGoalId(g.id)} style={{ color: EXPENSE }}><Trash2 size={14} /></button></div>
                <div className="h-3 rounded-full overflow-hidden mb-2" style={{ backgroundColor: MUTED_PANEL }}><div className="h-full" style={{ width: `${pct}%`, background: COUPLE }} /></div>
                <div className="flex justify-between text-xs font-bold" style={{ color: MUTED }}><span className="money-value">{fmtCurrency(g.currentAmount)} / {fmtCurrency(g.targetAmount)}</span><span>{pct.toFixed(0)}%</span></div>
              </div>
              <div className="flex gap-2 pt-4 mt-4 border-t" style={{ borderColor: BORDER }}>
                <button onClick={() => setModal({ type: "goalAdjust", item: g, direction: "withdraw" })} className="flex-1 py-2 rounded-xl text-xs font-bold" style={{ color: EXPENSE, border: `1px solid ${ALERT_BORDER}` }}>Retirar</button>
                <button onClick={() => setModal({ type: "goalAdjust", item: g, direction: "add" })} className="flex-1 py-2 rounded-xl text-xs font-bold text-white" style={{ background: COUPLE }}>Guardar</button>
              </div>
            </Card>
          );
        })}
      </div>
      {confirmDeleteGoalId && <ConfirmDialog title="Excluir meta?" message="Apagar esta meta permanentemente?" onConfirm={() => { removeItem("goals", confirmDeleteGoalId); setConfirmDeleteGoalId(null); showToast("Excluída"); }} onClose={() => setConfirmDeleteGoalId(null)} />}
    </div>
  );
}
