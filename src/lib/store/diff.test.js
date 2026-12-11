import { describe, it, expect } from "vitest";
import { diffDocs } from "./diff";
import { toDocs } from "./schema";
import { sampleData } from "../../test/fixtures";

const docsOf = (x) => toDocs(x);

describe("diffDocs", () => {
  it("sem mudança não gera operação", () => {
    expect(diffDocs(docsOf(sampleData()), docsOf(sampleData()))).toEqual([]);
  });

  it("item editado gera 1 operação no caminho do item", () => {
    const a = sampleData();
    const b = sampleData();
    b.transactions[0].amount = 99;
    expect(diffDocs(docsOf(a), docsOf(b))).toEqual([
      { docId: "tx-2026-12", path: ["items", "t1"], value: expect.objectContaining({ id: "t1", amount: 9900 }) },
    ]);
  });

  it("item removido gera operação remove", () => {
    const a = sampleData();
    const b = sampleData();
    b.goals = [];
    expect(diffDocs(docsOf(a), docsOf(b))).toEqual([{ docId: "list-goals", path: ["items", "g1"], remove: true }]);
  });

  it("item novo em mês novo cria operação no bloco do mês novo", () => {
    const a = sampleData();
    const b = sampleData();
    b.transactions.push({ ...b.transactions[0], id: "t9", date: "2027-01-02" });
    expect(diffDocs(docsOf(a), docsOf(b))).toEqual([
      { docId: "tx-2027-01", path: ["items", "t9"], value: expect.objectContaining({ id: "t9" }) },
    ]);
  });

  it("campo de core mudado gera 1 operação", () => {
    const a = sampleData();
    const b = sampleData();
    b.settings = { ...b.settings, cardStatementStartMonth: "2027-01" };
    expect(diffDocs(docsOf(a), docsOf(b))).toEqual([
      { docId: "core", path: ["fields", "settings"], value: expect.objectContaining({ cardStatementStartMonth: "2027-01" }) },
    ]);
  });

  it("campo removido do core gera remove", () => {
    const a = { ...sampleData(), extra: 1 };
    const b = sampleData();
    expect(diffDocs(docsOf(a), docsOf(b))).toEqual([{ docId: "core", path: ["fields", "extra"], remove: true }]);
  });

  it("ordem das chaves não conta como mudança", () => {
    const a = sampleData();
    const b = sampleData();
    b.goals[0] = Object.fromEntries(Object.entries(b.goals[0]).reverse());
    expect(diffDocs(docsOf(a), docsOf(b))).toEqual([]);
  });

  it("mudar um lançamento de mês grava no mês novo ANTES de remover do antigo", () => {
    const a = sampleData();
    const b = sampleData();
    b.transactions[0].date = "2026-11-05";
    const ops = diffDocs(docsOf(a), docsOf(b));
    expect(ops.map((o) => (o.remove ? "remove" : "set"))).toEqual(["set", "remove"]);
    expect(ops[0].docId).toBe("tx-2026-11");
    expect(ops[1].docId).toBe("tx-2026-12");
  });

  it("mudar para um mês posterior também grava antes de remover", () => {
    const a = sampleData();
    const b = sampleData();
    b.transactions[0].date = "2027-01-05";
    const ops = diffDocs(docsOf(a), docsOf(b));
    expect(ops.map((o) => (o.remove ? "remove" : "set"))).toEqual(["set", "remove"]);
  });
});
