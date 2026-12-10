import { describe, it, expect } from "vitest";
import { fmtCurrency, fmtDate, fmtMonthLabel, parseDecimal } from "./format";

describe("formatação", () => {
  it("fmtCurrency formata em reais", () => expect(fmtCurrency(1234.5)).toBe("R$ 1.234,50"));
  it("fmtDate formata dd/mm/aaaa", () => expect(fmtDate("2026-12-31")).toBe("31/12/2026"));
  it("fmtMonthLabel começa com o mês abreviado", () => expect(fmtMonthLabel("2026-12").startsWith("Dez")).toBe(true));
});

describe("parseDecimal", () => {
  it.each([
    ["1.234,56", 1234.56],
    ["12,5", 12.5],
    ["1234.56", 1234.56],
    [" 7 ", 7],
    [12, 12],
    ["-5", -5],
  ])("lê %j como %j", (input, expected) => expect(parseDecimal(input)).toBe(expected));
  it.each([[""], ["abc"], [null]])("devolve null para %j", (input) => expect(parseDecimal(input)).toBeNull());
});
