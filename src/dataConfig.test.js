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
  const pay = (over = {}) => ({ id: "sp1", cardId: "c1", month: "2026-12", date: "2026-12-10", amount: 400, ...over });
  it("começa com lista vazia", () => {
    expect(migrateData({}).statementPayments).toEqual([]);
  });
  it("lista que não é array vira vazia", () => {
    expect(migrateData({ statementPayments: "x" }).statementPayments).toEqual([]);
    expect(migrateData({ statementPayments: { a: 1 } }).statementPayments).toEqual([]);
  });
  it("mantém pagamento válido", () => {
    expect(migrateData({ statementPayments: [pay()] }).statementPayments).toEqual([pay()]);
  });
  it.each([
    ["sem id", { id: "" }],
    ["sem cartão", { cardId: "" }],
    ["mês inválido", { month: "2026-13" }],
    ["data inválida", { date: "2026-02-31" }],
    ["valor zero", { amount: 0 }],
    ["valor negativo", { amount: -5 }],
    ["valor não numérico", { amount: "abc" }],
    ["mais de 2 casas", { amount: 10.005 }],
  ])("descarta pagamento %s", (_n, over) => {
    expect(migrateData({ statementPayments: [pay(over), pay({ id: "ok" })] }).statementPayments.map((p) => p.id)).toEqual(["ok"]);
  });
  it("descarta pagamento com id repetido, ficando com o primeiro", () => {
    const out = migrateData({ statementPayments: [pay({ amount: 1 }), pay({ amount: 2 })] }).statementPayments;
    expect(out).toHaveLength(1);
    expect(out[0].amount).toBe(1);
  });
});
