import { addMonths, todayStr } from "./dates";
import { toCents, fromCents, splitInstallments } from "./money";

const START_MONTH_DEFAULT = "2026-11";
// A regra "vence no mês seguinte" só vale para faturas deste mês em diante; antes disso o vencimento fica no mesmo mês.
export const DUE_SHIFT_START_MONTH = "2027-01";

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

// Vencimento da fatura do mês `month`: a partir de `shiftFrom`, se vence no dia do fechamento ou antes, é no mês seguinte.
export function statementDueDate(month, closingDay, dueDay, shiftFrom = DUE_SHIFT_START_MONTH) {
  const due = Math.max(1, Number(dueDay) || 10);
  const shifts = String(month) >= shiftFrom && due <= Math.max(1, Number(closingDay) || 1);
  const dueMonth = shifts ? addMonths(month, 1) : month;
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

// Faturas são derivadas dos cartões e compras; nada disso é gravado em `transactions`.
export function buildCardStatements(data) {
  const startMonth = cardStatementStartMonth(data);
  const paid = data?.paidStatements || {};
  const cards = (data?.cards || []).filter((c) => c.profileKey === "p1" || c.profileKey === "p2");
  const rows = [];
  cards.forEach((card) => {
    const cents = new Map();
    (data.cardPurchases || []).filter((p) => p.cardId === card.id).forEach((purchase) => {
      purchaseInstallments(purchase, card).forEach(({ month, amountCents }) => {
        if (month < startMonth) return;
        cents.set(month, (cents.get(month) || 0) + amountCents);
      });
    });
    [...cents.keys()].sort().forEach((month) => {
      rows.push({
        id: `card-statement-${card.id}-${month}`,
        profileKey: card.profileKey,
        direction: "out",
        description: `Cartão de Crédito • ${card.name}`,
        category: "Fatura de Cartão",
        categoryId: null,
        amount: fromCents(cents.get(month)),
        date: statementDueDate(month, card.closingDay, card.dueDay),
        status: paid[`${card.id}-${month}`] ? "paid" : "pending",
        bank: card.name || "Cartão de Crédito",
        accountId: null,
        cardId: card.id,
        statementMonth: month,
        isCardStatement: true,
      });
    });
  });
  return rows;
}

export function withCardStatements(data) {
  const manual = (data?.transactions || []).filter((t) => !t.isCardStatement);
  return { ...data, transactions: [...manual, ...buildCardStatements(data)] };
}

export function toggleStatementPaid(data, cardId, month) {
  const key = `${cardId}-${month}`;
  const next = { ...(data.paidStatements || {}) };
  if (next[key]) delete next[key]; else next[key] = true;
  return { ...data, paidStatements: next };
}

export function setCardActive(data, cardId, active) {
  return { ...data, cards: (data.cards || []).map((c) => (c.id === cardId ? { ...c, active } : c)) };
}

export function deleteCardWithPurchases(data, cardId) {
  const paid = Object.fromEntries(Object.entries(data.paidStatements || {}).filter(([key]) => !key.startsWith(`${cardId}-`)));
  return {
    ...data,
    cards: (data.cards || []).filter((c) => c.id !== cardId),
    cardPurchases: (data.cardPurchases || []).filter((p) => p.cardId !== cardId),
    paidStatements: paid,
  };
}
