import { describe, it, expect, vi } from "vitest";
import { planMigration, runMigration, MigrationError } from "./migrate";
import { createFakeFirestore } from "./fakeFirestore";
import { sampleData } from "../../test/fixtures";

function setup(overrides = {}) {
  const fake = createFakeFirestore();
  const paths = [];
  const baseDoc = fake.deps.doc;
  const cloudDeps = { ...fake.deps, doc: (db, ...p) => { paths.push(p.join("/")); return baseDoc(db, ...p); }, ...overrides };
  const order = [];
  const saveSafetyCopy = vi.fn(async () => { order.push(`safety@commits=${fake.stats.commits}`); return "antes-migracao-x"; });
  const run = (data = sampleData()) => runMigration({ db: fake.db, appId: "app", currentData: data, deps: { cloudDeps, saveSafetyCopy } });
  return { fake, paths, saveSafetyCopy, order, run };
}

describe("planMigration", () => {
  it("dados de exemplo conferem, com contagens e somas em centavos", () => {
    const { docs, report } = planMigration(sampleData());
    expect(report.ok).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.counts.transactions).toBe(1);
    expect(report.counts.cardPurchases).toBe(1);
    expect(report.sumsCents["transactions.amount"]).toBe(500000);
    expect(report.sumsCents["investments.marketValue"]).toBe(110000);
    expect(report.docCount).toBe(docs.size);
    expect(report.maxDocBytes).toBeGreaterThan(0);
  });

  it("item sem id gera ok:false com o motivo e nenhum documento", () => {
    const x = sampleData();
    delete x.cards[0].id;
    const { docs, report } = planMigration(x);
    expect(report.ok).toBe(false);
    expect(report.errors[0]).toMatchObject({ kind: "cards" });
    expect(docs.size).toBe(0);
  });

  it("valor com 3 casas decimais é recusado", () => {
    const x = sampleData();
    x.transactions[0].amount = 1.005;
    expect(planMigration(x).report.ok).toBe(false);
  });
});

describe("runMigration", () => {
  it("migra, confere relendo do servidor e só então grava o marcador", async () => {
    const { fake, run, order } = setup();
    const report = await run();
    expect(report.ok).toBe(true);
    expect(fake.docs.get("tx-2026-12").items.t1.amount).toBe(500000);
    expect(fake.docs.get("meta")).toMatchObject({ version: 2, report: { ok: true } });
    expect(fake.docs.get("meta").migratedAt).toEqual(expect.any(String));
    expect(order).toEqual(["safety@commits=0"]);
  });

  it("item sem id: recusa e não escreve nada, nem a cópia de segurança", async () => {
    const { fake, run, saveSafetyCopy } = setup();
    const x = sampleData();
    delete x.cards[0].id;
    await expect(run(x)).rejects.toBeInstanceOf(MigrationError);
    expect(fake.docs.size).toBe(0);
    expect(saveSafetyCopy).not.toHaveBeenCalled();
  });

  it("segunda execução recusa quando o marcador já existe", async () => {
    const { run } = setup();
    await run();
    await expect(run()).rejects.toThrow(/já/);
  });

  it("falha ao gravar os dados: sem marcador", async () => {
    let n = 0;
    const { fake, run } = setup({
      writeBatch: (db) => {
        const b = fake_wrap(db);
        const c = b.commit;
        b.commit = async () => { if (++n === 1) throw new Error("rede caiu"); return c(); };
        return b;
      },
    });
    function fake_wrap(db) { return fake.deps.writeBatch(db); }
    await expect(run()).rejects.toThrow("rede caiu");
    expect(fake.docs.has("meta")).toBe(false);
  });

  it("falha ao gravar o marcador, e a nova tentativa funciona sem duplicar", async () => {
    let n = 0;
    let failMarker = true;
    const { fake, run } = setup({
      writeBatch: (db) => {
        const b = fake.deps.writeBatch(db);
        const c = b.commit;
        b.commit = async () => {
          n += 1;
          if (failMarker && n === 2) throw new Error("marcador falhou");
          return c();
        };
        return b;
      },
    });
    await expect(run()).rejects.toThrow("marcador falhou");
    expect(fake.docs.has("meta")).toBe(false);
    failMarker = false;
    const report = await run();
    expect(report.ok).toBe(true);
    expect(Object.keys(fake.docs.get("tx-2026-12").items)).toEqual(["t1"]);
    expect(fake.docs.has("meta")).toBe(true);
  });

  it("releitura diferente do plano: não grava o marcador", async () => {
    const { fake, run } = setup({
      getDocsFromServer: async () => ({
        docs: [...fake.docs.entries()].map(([id, c]) => {
          const copy = JSON.parse(JSON.stringify(c));
          if (id === "tx-2026-12") copy.items.t1.amount = 1;
          return { id, data: () => copy };
        }),
      }),
    });
    await expect(run()).rejects.toThrow(/confer/);
    expect(fake.docs.has("meta")).toBe(false);
  });

  it("nunca escreve nem lê em finances/", async () => {
    const { paths, run } = setup();
    await run();
    expect(paths.some((p) => p.includes("finances"))).toBe(false);
    expect(paths.every((p) => p.includes("/v2"))).toBe(true);
  });

  it("nova tentativa com dados que mudaram: não sobra lançamento no mês antigo", async () => {
    let n = 0;
    let failMarker = true;
    const { fake, run } = setup({
      writeBatch: (db) => {
        const b = fake.deps.writeBatch(db);
        const c = b.commit;
        b.commit = async () => { n += 1; if (failMarker && n === 2) throw new Error("marcador falhou"); return c(); };
        return b;
      },
    });
    await expect(run()).rejects.toThrow("marcador falhou");
    failMarker = false;
    const mudado = sampleData();
    mudado.transactions[0].date = "2026-11-05";
    const report = await run(mudado);
    expect(report.ok).toBe(true);
    expect(fake.docs.get("tx-2026-12").items).toEqual({});
    expect(Object.keys(fake.docs.get("tx-2026-11").items)).toEqual(["t1"]);
  });

  it("releitura com texto alterado (mesmas somas e chaves): não grava o marcador", async () => {
    const { fake, run } = setup({
      getDocsFromServer: async () => ({
        docs: [...fake.docs.entries()].map(([id, c]) => {
          const copy = JSON.parse(JSON.stringify(c));
          if (id === "tx-2026-12") copy.items.t1.description = "OUTRA COISA";
          return { id, data: () => copy };
        }),
      }),
    });
    await expect(run()).rejects.toThrow(/confer/);
    expect(fake.docs.has("meta")).toBe(false);
  });
});

describe("planMigration: conferência item a item", () => {
  it("ruído de ponto flutuante (0.1+0.2) é aceito e vira 30 centavos", () => {
    const x = sampleData();
    x.transactions[0].amount = 0.1 + 0.2;
    const { docs, report } = planMigration(x);
    expect(report.ok).toBe(true);
    expect(docs.get("tx-2026-12").items.t1.amount).toBe(30);
  });

  it("dados do documento antigo diferentes dos da tela: recusa e não escreve nada", async () => {
    const fake = createFakeFirestore();
    const saveSafetyCopy = vi.fn(async () => {});
    const outro = sampleData();
    outro.transactions.push({ ...outro.transactions[0], id: "t2", amount: 1 });
    await expect(runMigration({
      db: fake.db, appId: "app", currentData: sampleData(),
      deps: { cloudDeps: fake.deps, saveSafetyCopy, readLegacy: async () => outro },
    })).rejects.toThrow(/outro aparelho/);
    expect(fake.docs.size).toBe(0);
    expect(saveSafetyCopy).not.toHaveBeenCalled();
  });

  it("dados do documento antigo iguais aos da tela: segue", async () => {
    const fake = createFakeFirestore();
    const report = await runMigration({
      db: fake.db, appId: "app", currentData: sampleData(),
      deps: { cloudDeps: fake.deps, saveSafetyCopy: vi.fn(async () => {}), readLegacy: async () => sampleData() },
    });
    expect(report.ok).toBe(true);
  });

  it("mudança só de status/descrição em outro aparelho (mesmas contagens e somas) também recusa", async () => {
    const fake = createFakeFirestore();
    const saveSafetyCopy = vi.fn(async () => {});
    const outro = sampleData();
    outro.transactions[0] = { ...outro.transactions[0], status: outro.transactions[0].status === "paid" ? "pending" : "paid", description: "editado no outro aparelho" };
    await expect(runMigration({
      db: fake.db, appId: "app", currentData: sampleData(),
      deps: { cloudDeps: fake.deps, saveSafetyCopy, readLegacy: async () => outro },
    })).rejects.toThrow(/outro aparelho/);
    expect(fake.docs.size).toBe(0);
    expect(saveSafetyCopy).not.toHaveBeenCalled();
  });
});
