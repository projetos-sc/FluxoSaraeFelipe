import { addMonths, todayStr } from "./dates";
import { toCents, fromCents, splitInstallments } from "./money";

const START_MONTH_DEFAULT = "2026-11";

function daysInMonth(month) {
  const [year, mon] = String(month).split("-").map(Number);
  return new Date(year, mon, 0).getDate();
}

function parseDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(`${m[1]}-${m[2]}`)) return null;
  return { month: `${m[1]}-${m[2]}`, day };
}

// Mês (AAAA-MM) da fatura em que a compra cai: depois do dia de fechamento vai para a seguinte.
export function statementMonthForPurchase(purchaseDate, closingDay) {
  const parsed = parseDate(purchaseDate);
  if (!parsed) return null;
  return parsed.day > Math.max(1, Number(closingDay) || 1) ? addMonths(parsed.month, 1) : parsed.month;
}

// Vencimento da fatura do mês `month`: se vence no dia do fechamento ou antes, é no mês seguinte.
export function statementDueDate(month, closingDay, dueDay) {
  const due = Math.max(1, Number(dueDay) || 10);
  const dueMonth = due <= Math.max(1, Number(closingDay) || 1) ? addMonths(month, 1) : month;
  return `${dueMonth}-${String(Math.min(due, daysInMonth(dueMonth))).padStart(2, "0")}`;
}

export function purchaseInstallments(purchase, card) {
  const totalCents = toCents(purchase?.totalAmount);
  const firstMonth = statementMonthForPurchase(purchase?.purchaseDate, card?.closingDay);
  if (!firstMonth || totalCents <= 0) return [];
  const count = Math.max(1, Number(purchase.installments) || 1);
  return splitInstallments(totalCents, count).map((amountCents, index) => ({ index, month: addMonths(firstMonth, index), amountCents }));
}

export function installmentsForCardMonth(cardPurchases, card, month) {
  const rows = [];
  (cardPurchases || []).filter((p) => p.cardId === card.id).forEach((p) => {
    const parts = purchaseInstallments(p, card);
    parts.forEach((part) => {
      if (part.month === month) rows.push({ id: `${p.id}-${part.index}`, description: p.description, amount: fromCents(part.amountCents), number: part.index + 1, of: parts.length, purchase: p });
    });
  });
  return rows;
}

export function cardStatementStartMonth(data) {
  const value = data?.settings?.cardStatementStartMonth;
  return /^\d{4}-\d{2}$/.test(String(value || "")) ? value : START_MONTH_DEFAULT;
}

export function defaultPurchaseDate(month, today = todayStr()) {
  return String(today).slice(0, 7) === month ? today : `${month}-01`;
}
