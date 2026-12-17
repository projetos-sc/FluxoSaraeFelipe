import { describe, it, expect } from "vitest";
import { transactionStatusInfo, transactionAffectsBalance, groupByDay, dayLabel } from "./transactions";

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


describe("groupByDay", () => {
  const t = (id, date, direction, amount, extra = {}) => ({ id, date, direction, amount, status: "paid", ...extra });
  it("agrupa por data, do dia mais recente ao mais antigo, mantendo a ordem dentro do dia", () => {
    const g = groupByDay([t("a", "2026-12-10", "out", 10), t("b", "2026-12-12", "out", 5), t("c", "2026-12-10", "in", 30), t("d", "2026-12-12", "in", 1)]);
    expect(g.map((x) => x.date)).toEqual(["2026-12-12", "2026-12-10"]);
    expect(g[1].items.map((x) => x.id)).toEqual(["a", "c"]);
  });
  it("o saldo do dia é receitas menos despesas, em centavos exatos", () => {
    const g = groupByDay([t("a", "2026-12-10", "out", 0.1), t("b", "2026-12-10", "out", 0.2), t("c", "2026-12-10", "in", 1)]);
    expect(g[0].net).toBe(0.7);
  });
  it("saldo negativo quando só há despesas e lista vazia não gera grupos", () => {
    expect(groupByDay([t("a", "2026-12-10", "out", 12.5)])[0].net).toBe(-12.5);
    expect(groupByDay([])).toEqual([]);
  });
  it("conta os itens do dia", () => {
    expect(groupByDay([t("a", "2026-12-10", "out", 1), t("b", "2026-12-10", "out", 1)])[0].count).toBe(2);
  });
});

describe("dayLabel", () => {
  it("Hoje e Ontem com a data", () => {
    expect(dayLabel("2026-12-14", "2026-12-14")).toBe("Hoje, 14/12");
    expect(dayLabel("2026-12-13", "2026-12-14")).toBe("Ontem, 13/12");
  });
  it("outros dias: dia da semana abreviado e data", () => {
    expect(dayLabel("2026-12-12", "2026-12-14")).toBe("sáb, 12/12");
    expect(dayLabel("2026-12-10", "2026-12-14")).toBe("qui, 10/12");
  });
  it("Ontem funciona na virada de mês e de ano", () => {
    expect(dayLabel("2026-11-30", "2026-12-01")).toBe("Ontem, 30/11");
    expect(dayLabel("2025-12-31", "2026-01-01")).toBe("Ontem, 31/12");
  });
});
