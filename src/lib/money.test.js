import { describe, it, expect } from "vitest";
import { toCents, fromCents, addMoney, sumMoney, splitInstallments, parsePositiveMoney } from "./money";

describe("centavos", () => {
  it("soma dez vezes 0,10 dá exatamente 1", () => {
    expect(sumMoney(Array(10).fill(0.1))).toBe(1);
  });
  it("addMoney(0.1, 0.2) é exatamente 0.3", () => {
    expect(addMoney(0.1, 0.2)).toBe(0.3);
  });
  it("toCents e fromCents são inversos e tolerantes a lixo", () => {
    expect(toCents(12.34)).toBe(1234);
    expect(toCents("abc")).toBe(0);
    expect(toCents(undefined)).toBe(0);
    expect(fromCents(1234)).toBe(12.34);
  });
  it("sumMoney de lista vazia é 0", () => {
    expect(sumMoney([])).toBe(0);
  });
});

describe("splitInstallments", () => {
  it("100,00 em 3x dá 33,33 + 33,33 + 33,34", () => {
    expect(splitInstallments(10000, 3)).toEqual([3333, 3333, 3334]);
  });
  it("1 parcela devolve o total", () => {
    expect(splitInstallments(10000, 1)).toEqual([10000]);
  });
  it.each([[10000, 3], [9999, 7], [1, 4], [250000, 12]])("a soma de %i em %i parcelas fecha o total", (total, n) => {
    const parts = splitInstallments(total, n);
    expect(parts).toHaveLength(n);
    expect(parts.reduce((s, v) => s + v, 0)).toBe(total);
  });
});

describe("parsePositiveMoney", () => {
  it("aceita valor positivo", () => {
    expect(parsePositiveMoney("12.5")).toBe(12.5);
    expect(parsePositiveMoney(7)).toBe(7);
  });
  it.each([["0"], ["-3"], [""], ["abc"], [NaN], [null], [undefined]])("recusa %j", (v) => {
    expect(parsePositiveMoney(v)).toBeNull();
  });
  it("allowZero aceita 0 mas não negativo", () => {
    expect(parsePositiveMoney("0", true)).toBe(0);
    expect(parsePositiveMoney("-1", true)).toBeNull();
  });
  it("arredonda para 2 casas", () => {
    expect(parsePositiveMoney("10.006")).toBe(10.01);
  });
});
