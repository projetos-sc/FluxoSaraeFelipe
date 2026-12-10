import { describe, it, expect } from "vitest";
import { getInvestmentSummary, recordNetWorthSnapshot, netWorthSeries } from "./investments";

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

describe("recordNetWorthSnapshot", () => {
  const d = (history = []) => ({
    investments: [
      { profileKey: "p1", investedAmount: 900, marketValue: 1000 },
      { profileKey: "p2", investedAmount: 400, marketValue: 500 },
      { profileKey: "p3", investedAmount: 1, marketValue: 7 },
    ],
    netWorthHistory: history,
  });
  it("guarda o total do casal e o valor de cada perfil", () => {
    expect(recordNetWorthSnapshot(d(), "2026-12")).toEqual([{ month: "2026-12", total: 1500, byProfile: { p1: 1000, p2: 500 } }]);
  });
  it("registrar o mesmo mês duas vezes substitui, sem duplicar", () => {
    const first = recordNetWorthSnapshot(d(), "2026-12");
    const again = recordNetWorthSnapshot({ ...d(first), investments: [{ profileKey: "p1", investedAmount: 1, marketValue: 2000 }] }, "2026-12");
    expect(again).toEqual([{ month: "2026-12", total: 2000, byProfile: { p1: 2000, p2: 0 } }]);
  });
  it("mantém o histórico ordenado por mês", () => {
    const out = recordNetWorthSnapshot(d([{ month: "2027-01", total: 1 }, { month: "2026-10", total: 2 }]), "2026-12");
    expect(out.map((h) => h.month)).toEqual(["2026-10", "2026-12", "2027-01"]);
  });
  it("soma em centavos", () => {
    const data = { investments: [{ profileKey: "p1", marketValue: 0.1 }, { profileKey: "p2", marketValue: 0.2 }] };
    expect(recordNetWorthSnapshot(data, "2026-12")[0].total).toBe(0.3);
  });
});

describe("netWorthSeries", () => {
  const history = [{ month: "2026-10", total: 900 }, { month: "2026-12", total: 1500, byProfile: { p1: 1000, p2: 500 } }];
  it("casal usa o total, inclusive das entradas antigas", () => {
    expect(netWorthSeries(history, "all")).toEqual([{ month: "2026-10", total: 900 }, { month: "2026-12", total: 1500 }]);
  });
  it("perfil individual omite entradas antigas sem byProfile", () => {
    expect(netWorthSeries(history, "p1")).toEqual([{ month: "2026-12", total: 1000 }]);
    expect(netWorthSeries(history, "p2")).toEqual([{ month: "2026-12", total: 500 }]);
  });
  it("perfil p3 e histórico ausente dão lista vazia", () => {
    expect(netWorthSeries(history, "p3")).toEqual([]);
    expect(netWorthSeries(undefined, "all")).toEqual([]);
  });
});

describe("getInvestmentSummary soma em centavos", () => {
  it("0,1 + 0,2 dá exatamente 0,3", () => {
    const s = getInvestmentSummary({ investments: [{ profileKey: "p1", investedAmount: 0.1, marketValue: 0.1 }, { profileKey: "p1", investedAmount: 0.2, marketValue: 0.2 }] }, "p1");
    expect([s.invested, s.market, s.gain]).toEqual([0.3, 0.3, 0]);
  });
});
