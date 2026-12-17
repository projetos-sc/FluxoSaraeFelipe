import { toCents, fromCents } from "./money";
import { COUPLE, INCOME, INCOME_BG, PAPER } from "../theme";

export function transactionStatusInfo(transaction) {
  const direction = transaction?.direction || "out";
  const status = transaction?.status || (direction === "in" ? "received" : "paid");
  if (direction === "in") {
    return status === "pending"
      ? { label: "Pendente", color: COUPLE, bg: PAPER + "22", nextStatus: "received", nextLabel: "Recebido" }
      : { label: "Recebido", color: INCOME, bg: INCOME_BG, nextStatus: "pending", nextLabel: "Pendente" };
  }
  return status === "pending"
    ? { label: "Pendente", color: COUPLE, bg: PAPER + "22", nextStatus: "paid", nextLabel: "Paga" }
    : { label: "Paga", color: INCOME, bg: INCOME_BG, nextStatus: "pending", nextLabel: "Pendente" };
}

export const transactionAffectsBalance = (transaction) => transaction?.status !== "pending";

const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

// Agrupa lançamentos por data, do dia mais recente ao mais antigo (a ordem dentro do dia é a de entrada).
// "net" é receitas menos despesas do dia, somado em centavos para não acumular erro.
export function groupByDay(items) {
  const groups = [];
  const byDate = new Map();
  for (const t of items || []) {
    let g = byDate.get(t.date);
    if (!g) { g = { date: t.date, items: [], cents: 0 }; byDate.set(t.date, g); groups.push(g); }
    g.items.push(t);
    g.cents += (t.direction === "in" ? 1 : -1) * toCents(t.amount);
  }
  groups.sort((a, b) => b.date.localeCompare(a.date));
  return groups.map(({ date, items: list, cents }) => ({ date, items: list, count: list.length, net: fromCents(cents) }));
}

// "Hoje, 14/12", "Ontem, 13/12" ou "sáb, 12/12". Usa só partes da data (sem fuso).
export function dayLabel(date, today) {
  const [y, m, d] = date.split("-").map(Number);
  const dm = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
  if (date === today) return `Hoje, ${dm}`;
  const [ty, tm, td] = today.split("-").map(Number);
  const ontem = new Date(Date.UTC(ty, tm - 1, td - 1)).toISOString().slice(0, 10);
  if (date === ontem) return `Ontem, ${dm}`;
  return `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${dm}`;
}
