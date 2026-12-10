import { addMoney } from "./money";

export function getInvestmentSummary(data, profileFilter = "all") {
  const items = (data.investments || []).filter((i) =>
    profileFilter === "all"
      ? (i.profileKey === "p1" || i.profileKey === "p2")
      : i.profileKey === profileFilter
  );
  const invested = items.reduce((sum, i) => sum + Number(i.investedAmount || 0), 0);
  const market = items.reduce((sum, i) => sum + Number(i.marketValue || 0), 0);
  const gain = market - invested;
  const gainPct = invested > 0 ? (gain / invested) * 100 : 0;
  return { items, invested, market, gain, gainPct, count: items.length };
}

// Entrada do histórico de patrimônio: sempre o total do casal e o valor de cada perfil,
// independentemente do filtro que estiver na tela.
export function recordNetWorthSnapshot(data, month) {
  const p1 = getInvestmentSummary(data, "p1").market;
  const p2 = getInvestmentSummary(data, "p2").market;
  const entry = { month, total: addMoney(p1, p2), byProfile: { p1, p2 } };
  const rest = (data.netWorthHistory || []).filter((h) => h.month !== month);
  return [...rest, entry].sort((a, b) => a.month.localeCompare(b.month));
}

// Série do gráfico: entradas antigas (sem byProfile) só existem para o casal.
export function netWorthSeries(history, profileFilter) {
  const list = Array.isArray(history) ? history : [];
  if (profileFilter === "all") return list.map((h) => ({ month: h.month, total: h.total }));
  if (profileFilter !== "p1" && profileFilter !== "p2") return [];
  return list.filter((h) => h.byProfile).map((h) => ({ month: h.month, total: Number(h.byProfile[profileFilter]) || 0 }));
}
