import { describe, it, expect } from "vitest";
import { writeBackupDoc, readBackupData, deleteBackupDoc, backupCounts, MAX_INLINE_CHARS, CHUNK_CHARS } from "./backupDocs";
import { sampleData } from "../test/fixtures";
import { clonePersistedData } from "./localBackup";

const BASE = "artifacts/app/public/data/backups/";

function fakeDb({ failOn } = {}) {
  const store = new Map();
  const deps = {
    doc: (_db, ...p) => ({ path: p.join("/") }),
    getDoc: async (ref) => ({ exists: () => store.has(ref.path), data: () => (store.has(ref.path) ? structuredClone(store.get(ref.path)) : undefined) }),
    setDoc: async (ref, v) => { if (failOn && failOn(ref.path)) throw new Error("rede"); store.set(ref.path, structuredClone(v)); },
    deleteDoc: async (ref) => { store.delete(ref.path); },
  };
  return { store, deps };
}

function bigData(desc) {
  const d = sampleData();
  const base = d.transactions[0];
  d.transactions = Array.from({ length: 3000 }, (_, i) => ({ ...base, id: "t" + i, description: desc + i }));
  return d;
}
const lone = (s) => /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);

describe("backupDocs", () => {
  it("cópia pequena fica num documento só, com contagens", async () => {
    const { store, deps } = fakeDb();
    const d = sampleData();
    await writeBackupDoc({ db: {}, appId: "app", id: "2026-12-11", fields: { date: "2026-12-11" }, data: d, deps });
    expect([...store.keys()]).toEqual([BASE + "2026-12-11"]);
    const main = store.get(BASE + "2026-12-11");
    expect(main.chunked).toBeUndefined();
    expect(main.counts).toEqual(backupCounts(d));
    expect(await readBackupData({ db: {}, appId: "app", id: "2026-12-11", main, deps })).toEqual(clonePersistedData(d));
  });

  it("cópia grande vira partes, nenhuma passa do limite, e volta idêntica (acentos e emoji)", async () => {
    const { store, deps } = fakeDb();
    const d = bigData("Descrição ação 😀 ");
    expect(JSON.stringify(clonePersistedData(d)).length).toBeGreaterThan(MAX_INLINE_CHARS * 2);
    await writeBackupDoc({ db: {}, appId: "app", id: "antes-x", fields: { kind: "safety" }, data: d, deps });
    const main = store.get(BASE + "antes-x");
    expect(main.chunked).toBe(true);
    expect(main.parts).toBeGreaterThanOrEqual(3);
    expect(main.data).toBeUndefined();
    for (let i = 0; i < main.parts; i++) {
      const text = store.get(BASE + `antes-x__p${i}`).text;
      expect(text.length).toBeLessThanOrEqual(CHUNK_CHARS);
      expect(Buffer.byteLength(text, "utf8")).toBeLessThan(900000);
      expect(lone(text)).toBe(false);
    }
    expect(await readBackupData({ db: {}, appId: "app", id: "antes-x", main, deps })).toEqual(clonePersistedData(d));
  });

  it("corte exatamente no meio de um emoji não corrompe nada", async () => {
    const { store, deps } = fakeDb();
    // Texto grande de emojis (par de caracteres cada): os cortes caem em posições variadas.
    const d = bigData("😀😀😀😀😀😀😀😀😀😀");
    await writeBackupDoc({ db: {}, appId: "app", id: "x", fields: {}, data: d, deps });
    const main = store.get(BASE + "x");
    for (let i = 0; i < main.parts; i++) expect(lone(store.get(BASE + `x__p${i}`).text)).toBe(false);
    expect(await readBackupData({ db: {}, appId: "app", id: "x", main, deps })).toEqual(clonePersistedData(d));
  });

  it("falha ao gravar uma parte: o documento principal NÃO é gravado", async () => {
    const { store, deps } = fakeDb({ failOn: (p) => p.endsWith("__p1") });
    await expect(writeBackupDoc({ db: {}, appId: "app", id: "y", fields: {}, data: bigData("abc "), deps })).rejects.toThrow("rede");
    expect(store.has(BASE + "y")).toBe(false);
  });

  it("parte faltando: erro claro, nunca devolve dado parcial", async () => {
    const { store, deps } = fakeDb();
    await writeBackupDoc({ db: {}, appId: "app", id: "z", fields: {}, data: bigData("abc "), deps });
    const main = store.get(BASE + "z");
    store.delete(BASE + "z__p1");
    await expect(readBackupData({ db: {}, appId: "app", id: "z", main, deps })).rejects.toThrow(/parte 2/);
  });

  it("texto corrompido: erro claro", async () => {
    const { store, deps } = fakeDb();
    await writeBackupDoc({ db: {}, appId: "app", id: "w", fields: {}, data: bigData("abc "), deps });
    const main = store.get(BASE + "w");
    store.set(BASE + "w__p0", { index: 0, text: "{não é json" });
    await expect(readBackupData({ db: {}, appId: "app", id: "w", main, deps })).rejects.toThrow(/corromp/i);
  });

  it("apagar remove as partes e o principal", async () => {
    const { store, deps } = fakeDb();
    await writeBackupDoc({ db: {}, appId: "app", id: "v", fields: {}, data: bigData("abc "), deps });
    const main = store.get(BASE + "v");
    await deleteBackupDoc({ db: {}, appId: "app", id: "v", main, deps });
    expect(store.size).toBe(0);
  });

  it("cópia antiga (campo data direto) continua legível", async () => {
    const { deps } = fakeDb();
    const old = { date: "2026-01-01", data: clonePersistedData(sampleData()) };
    expect(await readBackupData({ db: {}, appId: "app", id: "2026-01-01", main: old, deps })).toEqual(old.data);
  });
});
