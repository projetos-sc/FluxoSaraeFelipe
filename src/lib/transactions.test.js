import { describe, it, expect } from "vitest";
import { transactionStatusInfo, transactionAffectsBalance } from "./transactions";

describe("transactionAffectsBalance", () => {
  it("pendente não afeta o saldo", () => expect(transactionAffectsBalance({ status: "pending" })).toBe(false));
  it("paga afeta o saldo", () => expect(transactionAffectsBalance({ status: "paid" })).toBe(true));
  it("sem status afeta o saldo (dados antigos)", () => expect(transactionAffectsBalance({})).toBe(true));
});

describe("transactionStatusInfo", () => {
  it("despesa sem status é Paga e o próximo estado é pendente", () => {
    const info = transactionStatusInfo({ direction: "out" });
    expect(info.label).toBe("Paga");
    expect(info.nextStatus).toBe("pending");
  });
  it("receita pendente vira Recebido no próximo estado", () => {
    const info = transactionStatusInfo({ direction: "in", status: "pending" });
    expect(info.label).toBe("Pendente");
    expect(info.nextStatus).toBe("received");
  });
});
