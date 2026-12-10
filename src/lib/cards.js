export function statementMonthForInstallment(purchaseDate, offset) {
  const d = new Date(purchaseDate + "T00:00:00");
  let month = d.getMonth() + offset; let year = d.getFullYear();
  year += Math.floor(month / 12); month = ((month % 12) + 12) % 12;
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

export function installmentsForCardMonth(cardPurchases, card, month) {
  const rows = [];
  (cardPurchases || []).filter((p) => p.cardId === card.id).forEach((p) => {
    const total = Number(p.totalAmount) || 0; const n = Math.max(1, Number(p.installments) || 1);
    const baseVal = Math.floor((total / n) * 100) / 100;
    for (let i = 0; i < n; i++) {
      if (statementMonthForInstallment(p.purchaseDate, i) === month) {
        const per = (i === n - 1) ? Number((total - (baseVal * (n - 1))).toFixed(2)) : baseVal;
        rows.push({ id: `${p.id}-${i}`, description: p.description, amount: per, number: i + 1, of: n, purchase: p });
      }
    }
  });
  return rows;
}
