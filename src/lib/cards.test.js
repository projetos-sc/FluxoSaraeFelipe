import { describe, it, expect } from "vitest";
import {
  statementMonthForPurchase, statementDueDate, purchaseInstallments,
  installmentsForCardMonth, cardStatementStartMonth, defaultPurchaseDate,
} from "./cards";

describe("statementMonthForPurchase", () => {
  it("compra no dia do fechamento fica na fatura do mês", () => expect(statementMonthForPurchase("2026-11-10", 10)).toBe("2026-11"));
  it("compra no dia seguinte vai para a fatura seguinte", () => expect(statementMonthForPurchase("2026-11-11", 10)).toBe("2026-12"));
  it("virada de ano", () => expect(statementMonthForPurchase("2026-12-20", 10)).toBe("2027-01"));
  it("fechamento 31 em mês curto mantém o mês", () => expect(statementMonthForPurchase("2026-12-28", 31)).toBe("2026-12"));
  it("fechamento 1 e compra no dia 1 fica no mês", () => expect(statementMonthForPurchase("2026-11-01", 1)).toBe("2026-11"));
  it("data inválida dá null", () => { expect(statementMonthForPurchase("lixo", 10)).toBeNull(); expect(statementMonthForPurchase("", 10)).toBeNull(); });
});

describe("statementDueDate", () => {
  it("vencimento depois do fechamento fica no mesmo mês", () => expect(statementDueDate("2026-11", 10, 15)).toBe("2026-11-15"));
  it("vencimento antes do fechamento vai para o mês seguinte", () => expect(statementDueDate("2026-11", 25, 5)).toBe("2026-12-05"));
  it("virada de ano no vencimento", () => expect(statementDueDate("2026-12", 25, 5)).toBe("2027-01-05"));
  it("vencimento 31 vira o último dia do mês", () => {
    expect(statementDueDate("2027-01", 5, 31)).toBe("2027-01-31");
    expect(statementDueDate("2027-02", 5, 31)).toBe("2027-02-28");
  });
  it("fechamento igual ao vencimento vence no mês seguinte", () => expect(statementDueDate("2026-11", 10, 10)).toBe("2026-12-10"));
  it("vencimento ausente vale 10", () => expect(statementDueDate("2026-11", 1, undefined)).toBe("2026-11-10"));
});

describe("purchaseInstallments", () => {
  const card = { id: "c1", closingDay: 10, dueDay: 15 };
  it("R$ 100 em 3x comprado em 05/12 com fechamento 10", () => {
    const rows = purchaseInstallments({ purchaseDate: "2026-12-05", totalAmount: 100, installments: 3 }, card);
    expect(rows.map((r) => r.month)).toEqual(["2026-12", "2027-01", "2027-02"]);
    expect(rows.map((r) => r.amountCents)).toEqual([3333, 3333, 3334]);
    expect(rows.map((r) => r.index)).toEqual([0, 1, 2]);
  });
  it("compra depois do fechamento começa na fatura seguinte", () => {
    const rows = purchaseInstallments({ purchaseDate: "2026-12-20", totalAmount: 50, installments: 1 }, card);
    expect(rows).toEqual([{ index: 0, month: "2027-01", amountCents: 5000 }]);
  });
  it("data inválida ou total zero não gera parcelas", () => {
    expect(purchaseInstallments({ purchaseDate: "lixo", totalAmount: 10, installments: 1 }, card)).toEqual([]);
    expect(purchaseInstallments({ purchaseDate: "2026-12-05", totalAmount: 0, installments: 1 }, card)).toEqual([]);
  });
});

describe("installmentsForCardMonth", () => {
  const card = { id: "c1", closingDay: 10, dueDay: 15 };
  const purchases = [{ id: "p1", cardId: "c1", description: "TV", totalAmount: 100, installments: 3, purchaseDate: "2026-12-05" }];
  it.each([["2026-12", 33.33, 1], ["2027-01", 33.33, 2], ["2027-02", 33.34, 3]])("em %s a parcela é %d (nº %d)", (month, amount, number) => {
    const rows = installmentsForCardMonth(purchases, card, month);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: `p1-${number - 1}`, description: "TV", amount, number, of: 3 });
    expect(rows[0].purchase).toBe(purchases[0]);
  });
  it("mês fora do parcelamento não tem linhas", () => expect(installmentsForCardMonth(purchases, card, "2027-03")).toEqual([]));
  it("compra de outro cartão não entra", () => expect(installmentsForCardMonth(purchases, { id: "c2", closingDay: 10 }, "2026-12")).toEqual([]));
  it("respeita o fechamento: compra em 20/12 só aparece em janeiro", () => {
    const late = [{ id: "p2", cardId: "c1", description: "X", totalAmount: 10, installments: 1, purchaseDate: "2026-12-20" }];
    expect(installmentsForCardMonth(late, card, "2026-12")).toEqual([]);
    expect(installmentsForCardMonth(late, card, "2027-01")).toHaveLength(1);
  });
});

describe("cardStatementStartMonth", () => {
  it("padrão é 2026-11", () => expect(cardStatementStartMonth({})).toBe("2026-11"));
  it("usa a configuração válida", () => expect(cardStatementStartMonth({ settings: { cardStatementStartMonth: "2026-09" } })).toBe("2026-09"));
  it("valor inválido volta ao padrão", () => {
    expect(cardStatementStartMonth({ settings: { cardStatementStartMonth: "abc" } })).toBe("2026-11");
    expect(cardStatementStartMonth(null)).toBe("2026-11");
  });
});

describe("defaultPurchaseDate", () => {
  it("mês atual usa hoje", () => expect(defaultPurchaseDate("2026-12", "2026-12-09")).toBe("2026-12-09"));
  it("outro mês usa o dia 1", () => expect(defaultPurchaseDate("2026-11", "2026-12-09")).toBe("2026-11-01"));
});
