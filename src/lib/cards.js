import { addMonths, todayStr, isValidDateStr } from "./dates";
import { toCents, fromCents, splitInstallments } from "./money";
import { fmtCurrency } from "./format";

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

// Total da fatura de cada mês do cartão, em centavos (só meses a partir do mês de corte).
function monthTotals(data, card) {
  const startMonth = cardStatementStartMonth(data);
  const cents = new Map();
  (data?.cardPurchases || []).filter((p) => p.cardId === card.id).forEach((purchase) => {
    purchaseInstallments(purchase, card).forEach(({ month, amountCents }) => {
      if (month < startMonth) return;
      cents.set(month, (cents.get(month) || 0) + amountCents);
    });
  });
  return cents;
}

const byDateThenId = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// Pagamentos de uma fatura, em ordem de data (e id, para desempate).
export function statementPaymentsFor(data, cardId, month) {
  return (data?.statementPayments || []).filter((p) => p.cardId === cardId && p.month === month).sort(byDateThenId);
}

// Situação da fatura. Marcada como paga (paidStatements) vale como paga inteira, sem contar os pagamentos.
export function statementSummary(data, cardId, month) {
  const card = (data?.cards || []).find((c) => c.id === cardId);
  const totalCents = card ? monthTotals(data, card).get(month) || 0 : 0;
  const payments = statementPaymentsFor(data, cardId, month);
  const legacyPaid = !!(data?.paidStatements || {})[`${cardId}-${month}`];
  if (legacyPaid) return { totalCents, paidCents: totalCents, remainingCents: 0, overpaidCents: 0, legacyPaid, payments };
  const paidCents = payments.reduce((sum, p) => sum + toCents(p.amount), 0);
  return { totalCents, paidCents, remainingCents: Math.max(0, totalCents - paidCents), overpaidCents: Math.max(0, paidCents - totalCents), legacyPaid, payments };
}

// Confere um pagamento antes de gravar. `ignoreId` é o pagamento que está sendo editado.
export function validateStatementPayment(data, { cardId, month, date, amount, ignoreId }) {
  const n = Number(amount);
  const blank = amount === null || amount === undefined || String(amount).trim() === "";
  if (blank || !Number.isFinite(n) || n <= 0 || fromCents(toCents(n)) !== n) return { ok: false, error: "Valor inválido: informe um valor maior que zero, com até 2 casas decimais." };
  if (!isValidDateStr(date)) return { ok: false, error: "Data inválida: informe a data do pagamento." };
  const key = `${cardId}-${month}`;
  if ((data?.paidStatements || {})[key]) return { ok: false, error: "Esta fatura já está paga. Desmarque o pagamento total antes de registrar partes." };
  const others = { ...data, statementPayments: (data?.statementPayments || []).filter((p) => p.id !== ignoreId) };
  const { remainingCents } = statementSummary(others, cardId, month);
  if (toCents(n) > remainingCents) return { ok: false, error: `O valor passa do que falta na fatura (${fmtCurrency(fromCents(remainingCents))}).` };
  return { ok: true, amount: n };
}

// Faturas são derivadas dos cartões e compras; nada disso é gravado em `transactions`.
export function buildCardStatements(data) {
  const paid = data?.paidStatements || {};
  const cards = (data?.cards || []).filter((c) => c.profileKey === "p1" || c.profileKey === "p2");
  const rows = [];
  cards.forEach((card) => {
    const totals = monthTotals(data, card);
    const months = new Set(totals.keys());
    (data?.statementPayments || []).forEach((p) => { if (p.cardId === card.id) months.add(p.month); });
    [...months].sort().forEach((month) => {
      const common = { profileKey: card.profileKey, direction: "out", category: "Fatura de Cartão", categoryId: null, bank: card.name || "Cartão de Crédito", accountId: null, cardId: card.id, statementMonth: month, isCardStatement: true };
      const summary = statementSummary(data, card.id, month);
      if (!summary.legacyPaid) {
        summary.payments.forEach((p) => rows.push({ ...common, id: `card-payment-${p.id}`, description: `Pagamento de fatura • ${card.name}`, amount: p.amount, date: p.date, status: "paid", isStatementPayment: true, paymentId: p.id }));
        if (summary.remainingCents <= 0) return;
      } else if (summary.totalCents <= 0) return;
      const hasPayments = !summary.legacyPaid && summary.payments.length > 0;
      rows.push({
        ...common,
        id: `card-statement-${card.id}-${month}`,
        description: `Cartão de Crédito • ${card.name}`,
        amount: fromCents(summary.legacyPaid ? summary.totalCents : summary.remainingCents),
        date: statementDueDate(month, card.closingDay, card.dueDay),
        status: paid[`${card.id}-${month}`] ? "paid" : "pending",
        ...(hasPayments ? { hasPayments: true } : {}),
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
    statementPayments: (data.statementPayments || []).filter((p) => p.cardId !== cardId),
  };
}
