import { describe, it, expect } from "vitest";
import { toDocs, fromDocs, SchemaError, KINDS, docSizeBytes } from "./schema";
import { sampleData, emptyData } from "../../test/fixtures";

const clone = (x) => JSON.parse(JSON.stringify(x));

describe("schema: ida e volta", () => {
  it("fromDocs(toDocs(x)) devolve os mesmos dados de exemplo", () => {
    const x = sampleData();
    expect(fromDocs(toDocs(x))).toEqual(x);
  });

  it("dados vazios também fazem a ida e volta", () => {
    const x = emptyData();
    expect(fromDocs(toDocs(x))).toEqual(x);
  });

  it("campos desconhecidos do topo não se perdem (vão para core)", () => {
    const x = { ...sampleData(), campoFuturo: { a: 1 } };
    expect(fromDocs(toDocs(x)).campoFuturo).toEqual({ a: 1 });
  });

  it("vários itens voltam em ordem determinística (data e id)", () => {
    const x = sampleData();
    x.transactions = [
      { ...x.transactions[0], id: "b", date: "2026-12-10" },
      { ...x.transactions[0], id: "a", date: "2026-12-10" },
      { ...x.transactions[0], id: "c", date: "2026-11-30" },
    ];
    const out = fromDocs(toDocs(x)).transactions.map((t) => t.id);
    expect(out).toEqual(["c", "a", "b"]);
  });
});

describe("schema: documentos", () => {
  it("dinheiro sai em centavos inteiros e volta em reais", () => {
    const x = sampleData();
    x.transactions[0].amount = 10.5;
    x.initialBalances.p1 = 1234.56;
    const docs = toDocs(x);
    expect(docs.get("tx-2026-12").items.t1.amount).toBe(1050);
    expect(docs.get("core").fields.initialBalances.p1).toBe(123456);
    const back = fromDocs(docs);
    expect(back.transactions[0].amount).toBe(10.5);
    expect(back.initialBalances.p1).toBe(1234.56);
  });

  it("lançamentos de meses diferentes vão para blocos mensais", () => {
    const x = sampleData();
    x.transactions.push({ ...x.transactions[0], id: "t2", date: "2026-11-30" });
    const docs = toDocs(x);
    expect([...docs.keys()].filter((k) => k.startsWith("tx-")).sort()).toEqual(["tx-2026-11", "tx-2026-12"]);
    expect(Object.keys(docs.get("tx-2026-11").items)).toEqual(["t2"]);
  });

  it("lista vazia gera documento vazio (não some)", () => {
    const docs = toDocs(emptyData());
    expect(docs.get("list-cards")).toEqual({ items: {} });
    expect(docs.get("list-goals")).toEqual({ items: {} });
  });

  it("netWorthHistory usa o mês como chave e converte total e byProfile", () => {
    const x = sampleData();
    x.netWorthHistory = [{ month: "2026-11", total: 100.25, byProfile: { p1: 60.1, p2: 40.15 } }];
    const docs = toDocs(x);
    expect(docs.get("list-netWorthHistory").items["2026-11"]).toEqual({
      month: "2026-11", total: 10025, byProfile: { p1: 6010, p2: 4015 },
    });
    expect(fromDocs(docs).netWorthHistory).toEqual(x.netWorthHistory);
  });

  it("KINDS cobre lançamentos por mês e histórico por mês", () => {
    expect(KINDS.transactions.bucket).toBe("month");
    expect(KINDS.netWorthHistory.key).toBe("month");
  });

  it("docSizeBytes mede o JSON em bytes", () => {
    expect(docSizeBytes({ a: "é" })).toBe(new TextEncoder().encode('{"a":"é"}').length);
  });
});

describe("schema: recusa o que não dá para guardar sem perder", () => {
  const erro = (x) => {
    try { toDocs(x); } catch (e) { return e; }
    return null;
  };

  it("item sem id", () => {
    const x = sampleData();
    delete x.cards[0].id;
    const e = erro(x);
    expect(e).toBeInstanceOf(SchemaError);
    expect(e.details[0]).toMatchObject({ kind: "cards", reason: expect.stringContaining("sem identificador") });
  });

  it("id repetido", () => {
    const x = sampleData();
    x.goals.push(clone(x.goals[0]));
    const e = erro(x);
    expect(e.details[0]).toMatchObject({ kind: "goals", key: "g1", reason: expect.stringContaining("repetido") });
  });

  it("id com ponto ou barra", () => {
    const x = sampleData();
    x.goals[0].id = "a.b";
    expect(erro(x).details[0].reason).toMatch(/ponto|barra/);
  });

  it("data de lançamento fora de AAAA-MM-DD", () => {
    const x = sampleData();
    x.transactions[0].date = "12/05/2026";
    const e = erro(x);
    expect(e.details[0]).toMatchObject({ kind: "transactions", key: "t1", reason: expect.stringContaining("data") });
  });

  it("valor com mais de 2 casas decimais", () => {
    const x = sampleData();
    x.transactions[0].amount = 10.005;
    const e = erro(x);
    expect(e.details[0]).toMatchObject({ kind: "transactions", key: "t1", reason: expect.stringContaining("mais de 2 casas decimais") });
  });

  it("valor que não é número", () => {
    const x = sampleData();
    x.investments[0].marketValue = "abc";
    expect(erro(x).details[0].reason).toMatch(/número/);
  });

  it("junta todos os problemas em um só erro", () => {
    const x = sampleData();
    x.transactions[0].amount = 1.234;
    delete x.cards[0].id;
    expect(erro(x).details.length).toBe(2);
  });
});

describe("schema: duplicata entre blocos e compras divididas", () => {
  it("o mesmo lançamento em dois meses volta uma vez só (bloco mais novo) e dá para gravar de novo", () => {
    const x = sampleData();
    const docs = toDocs(x);
    docs.set("tx-2026-11", { items: { t1: { ...docs.get("tx-2026-12").items.t1, date: "2026-11-05", amount: 4000 } } });
    const back = fromDocs(docs);
    expect(back.transactions.filter((t) => t.id === "t1")).toHaveLength(1);
    expect(back.transactions[0].amount).toBe(5000);
    expect(() => toDocs(back)).not.toThrow();
  });

  it("compras no cartão ficam em até 8 documentos fixos por id e voltam todas", () => {
    const x = sampleData();
    x.cardPurchases = Array.from({ length: 50 }, (_, i) => ({ ...x.cardPurchases[0], id: `cp${i}` }));
    const docs = toDocs(x);
    const ids = [...docs.keys()].filter((k) => k.startsWith("list-cardPurchases"));
    expect(ids.length).toBeGreaterThan(1);
    expect(ids.length).toBeLessThanOrEqual(8);
    expect(ids.every((k) => /^list-cardPurchases-[0-7]$/.test(k))).toBe(true);
    expect(toDocs({ ...x }).get(ids[0])).toEqual(docs.get(ids[0]));
    expect(fromDocs(docs).cardPurchases.map((p) => p.id).sort()).toEqual(x.cardPurchases.map((p) => p.id).sort());
  });
});

describe("schema: pagamentos de fatura", () => {
  it("statementPayments é uma lista da nuvem com dinheiro em centavos", () => {
    expect(KINDS.statementPayments).toEqual({ key: "id", money: ["amount"] });
  });
  it("ida e volta mantém 12.34 e grava 1234 centavos em list-statementPayments", () => {
    const x = sampleData();
    x.statementPayments = [{ id: "sp1", cardId: "c1", month: "2026-12", date: "2026-12-10", amount: 12.34 }];
    const docs = toDocs(x);
    expect(docs.get("list-statementPayments").items.sp1.amount).toBe(1234);
    expect(fromDocs(docs)).toEqual(x);
  });
});
