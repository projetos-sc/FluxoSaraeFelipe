import { describe, it, expect } from "vitest";
import { installmentsForCardMonth } from "./cards";

const card = { id: "c1" };
const purchases = [{ id: "p1", cardId: "c1", description: "TV", totalAmount: 100, installments: 3, purchaseDate: "2026-11-01" }];

describe("installmentsForCardMonth (comportamento atual, a fase 2 reescreve)", () => {
  it.each([["2026-11", 33.33, 1], ["2026-12", 33.33, 2], ["2027-01", 33.34, 3]])("em %s a parcela é %d (nº %d)", (month, amount, number) => {
    const rows = installmentsForCardMonth(purchases, card, month);
    expect(rows).toHaveLength(1);
    expect(rows[0].amount).toBe(amount);
    expect(rows[0].number).toBe(number);
  });
  it("mês fora do parcelamento não tem linhas", () => expect(installmentsForCardMonth(purchases, card, "2027-02")).toEqual([]));
  it("compra de outro cartão não entra", () => expect(installmentsForCardMonth(purchases, { id: "c2" }, "2026-11")).toEqual([]));
});
