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
