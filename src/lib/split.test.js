import { describe, it, expect } from "vitest";
import { sharePercents } from "./split";

describe("sharePercents", () => {
  it("divide em porcentagens inteiras que somam 100", () => {
    expect(sharePercents([600, 400])).toEqual([60, 40]);
    expect(sharePercents([1, 2])).toEqual([33, 67]);
    expect(sharePercents([1, 1, 1])).toEqual([34, 33, 33]); // o resto vai para quem tem a maior sobra; empate: o primeiro
  });
  it("sempre soma 100 quando há total, mesmo com centavos", () => {
    for (const v of [[333.33, 666.67], [0.01, 0.02, 0.03], [10.5, 20.25, 30.1, 5]]) {
      expect(sharePercents(v).reduce((a, b) => a + b, 0)).toBe(100);
    }
  });
  it("sem total (tudo zero ou vazio) devolve zeros", () => {
    expect(sharePercents([0, 0])).toEqual([0, 0]);
    expect(sharePercents([])).toEqual([]);
  });
  it("um só valor positivo fica com 100", () => {
    expect(sharePercents([0, 250])).toEqual([0, 100]);
  });
});
