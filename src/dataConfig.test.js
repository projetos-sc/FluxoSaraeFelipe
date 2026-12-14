import { describe, it, expect } from "vitest";
import { migrateData } from "./dataConfig";

const card = { id: "c1", profileKey: "p1", name: "Nubank", closingDay: 10, dueDay: 15, active: true };
const stored = (status) => ({ id: "card-statement-c1-2026-12", isCardStatement: true, cardId: "c1", statementMonth: "2026-12", status, direction: "out", amount: 50, date: "2026-12-15", profileKey: "p1" });

describe("migrateData e faturas", () => {
  it("fatura gravada como paga vira paidStatements e sai de transactions", () => {
    const out = migrateData({ cards: [card], transactions: [stored("paid")], paidStatements: {} });
    expect(out.paidStatements["c1-2026-12"]).toBe(true);
    expect(out.transactions.some((t) => t.isCardStatement)).toBe(false);
  });
  it("fatura marcada só em paidStatements continua paga", () => {
    const out = migrateData({ cards: [card], transactions: [stored("pending")], paidStatements: { "c1-2026-12": true } });
    expect(out.paidStatements["c1-2026-12"]).toBe(true);
  });
  it("fatura pendente nos dois lugares continua sem marca", () => {
    const out = migrateData({ cards: [card], transactions: [stored("pending")], paidStatements: {} });
    expect(out.paidStatements["c1-2026-12"]).toBeUndefined();
  });
  it("lançamentos manuais são preservados", () => {
    const manual = { id: "t1", profileKey: "p1", date: "2026-12-05", description: "Salário", category: "Salário", direction: "in", amount: 10, status: "received", bank: "Carteira" };
    expect(migrateData({ transactions: [manual, stored("paid")] }).transactions.map((t) => t.id)).toEqual(["t1"]);
  });
});

describe("migrateData e configurações", () => {
  it("settings padrão tem o corte 2026-11", () => expect(migrateData({}).settings.cardStatementStartMonth).toBe("2026-11"));
  it("respeita o corte existente", () => expect(migrateData({ settings: { cardStatementStartMonth: "2026-09" } }).settings.cardStatementStartMonth).toBe("2026-09"));
});

describe("migrateData e pagamentos de fatura", () => {
  const ok = { id: "sp1", cardId: "c1", month: "2026-12", date: "2026-12-10", amount: 12.34 };
  it("sem a lista devolve statementPayments vazio", () => {
    expect(migrateData({}).statementPayments).toEqual([]);
  });
  it("lista que não é array vira vazia", () => {
    expect(migrateData({ statementPayments: "x" }).statementPayments).toEqual([]);
    expect(migrateData({ statementPayments: { a: 1 } }).statementPayments).toEqual([]);
  });
  it("mantém pagamento válido", () => {
    expect(migrateData({ statementPayments: [ok] }).statementPayments).toEqual([ok]);
  });
  it("descarta itens sem id, cardId, mês/data válidos ou com valor não positivo", () => {
    const bad = [
      { ...ok, id: "" },
      { ...ok, id: "b2", cardId: "" },
      { ...ok, id: "b3", month: "2026-13" },
      { ...ok, id: "b4", date: "2026-02-31" },
      { ...ok, id: "b5", date: "texto" },
      { ...ok, id: "b6", amount: 0 },
      { ...ok, id: "b7", amount: -5 },
      { ...ok, id: "b8", amount: "abc" },
      null,
    ];
    expect(migrateData({ statementPayments: [...bad, ok] }).statementPayments).toEqual([ok]);
  });
  it("normaliza o valor a centavos", () => {
    const out = migrateData({ statementPayments: [{ ...ok, amount: 0.1 + 0.2 }] });
    expect(out.statementPayments[0].amount).toBe(0.3);
  });
});
