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
