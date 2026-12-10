import { describe, it, expect } from "vitest";
import { getInvestmentSummary } from "./investments";

const data = {
  investments: [
    { profileKey: "p1", investedAmount: 100, marketValue: 120 },
    { profileKey: "p2", investedAmount: 50, marketValue: 40 },
    { profileKey: "p3", investedAmount: 999, marketValue: 999 },
  ],
};

describe("getInvestmentSummary", () => {
  it("visão do casal soma só p1 e p2", () => {
    const s = getInvestmentSummary(data, "all");
    expect([s.invested, s.market, s.gain, s.count]).toEqual([150, 160, 10, 2]);
  });
  it("filtra um perfil específico", () => expect(getInvestmentSummary(data, "p3").count).toBe(1));
  it("sem investimentos devolve zeros", () => {
    const s = getInvestmentSummary({}, "all");
    expect([s.invested, s.market, s.gainPct, s.count]).toEqual([0, 0, 0, 0]);
  });
});
