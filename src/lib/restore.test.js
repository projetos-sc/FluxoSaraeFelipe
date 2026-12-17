import { describe, it, expect, vi } from "vitest";
import { saveSafetyCopy, listDailyBackups, latestDailyBackupDate, restoreWithSafety } from "./restore";
import { DATE_ID } from "./dailyBackup";
import { DEFAULT_STATE } from "../dataConfig";

function fakeStore(initial = {}) {
  const store = new Map(Object.entries(initial));
  const deps = {
    doc: (_db, ...segs) => ({ path: segs.join("/") }),
    collection: (_db, ...segs) => ({ path: segs.join("/") }),
    getDoc: vi.fn(async (ref) => ({ exists: () => store.has(ref.path), data: () => store.get(ref.path) })),
    setDoc: vi.fn(async (ref, value) => { store.set(ref.path, value); }),
    getDocs: vi.fn(async (col) => ({
      docs: [...store.entries()].filter(([k]) => k.startsWith(col.path + "/")).map(([k, v]) => ({ id: k.slice(col.path.length + 1), data: () => v })),
    })),
  };
  return { store, deps };
}
const BASE = "artifacts/app/public/data/backups";
const withTx = (n) => ({ ...DEFAULT_STATE, transactions: Array.from({ length: n }, (_, i) => ({ id: "t" + i })) });
const now = new Date("2026-12-12T10:30:15.123Z");

describe("saveSafetyCopy", () => {
  it("grava uma cópia de segurança que a limpeza automática não toca", async () => {
    const { store, deps } = fakeStore();
    const id = await saveSafetyCopy({ db: {}, appId: "app", data: withTx(2), reason: "arquivo", now, deps });
    expect(id.startsWith("antes-arquivo-")).toBe(true);
    expect(DATE_ID.test(id)).toBe(false);
    const saved = store.get(`${BASE}/${id}`);
    expect(saved.kind).toBe("safety");
    expect(saved.data.transactions).toHaveLength(2);
    expect(saved.savedAt).toBe(now.toISOString());
  });
});

describe("listDailyBackups", () => {
  it("lista só as cópias diárias, da mais nova para a mais antiga, com contagem", async () => {
    const { deps } = fakeStore({
      [`${BASE}/2026-12-10`]: { date: "2026-12-10", savedAt: "a", data: withTx(1) },
      [`${BASE}/2026-12-11`]: { date: "2026-12-11", savedAt: "b", data: withTx(3) },
      [`${BASE}/antes-arquivo-x`]: { kind: "safety", data: withTx(9) },
    });
    const list = await listDailyBackups({ db: {}, appId: "app", deps });
    expect(list.map((b) => b.date)).toEqual(["2026-12-11", "2026-12-10"]);
    expect(list[0].transactions).toBe(3);
    expect(list[0].data.transactions).toHaveLength(3);
  });
});

describe("restoreWithSafety", () => {
  it("guarda o estado atual ANTES de aplicar a restauração", async () => {
    const { deps } = fakeStore();
    const order = [];
    deps.setDoc.mockImplementation(async () => { order.push("safety"); });
    const apply = vi.fn(() => order.push("apply"));
    await restoreWithSafety({ db: {}, appId: "app", currentData: withTx(2), restoredData: withTx(5), reason: "diaria", apply, now, deps });
    expect(order).toEqual(["safety", "apply"]);
    expect(apply).toHaveBeenCalledWith(expect.objectContaining({ transactions: expect.any(Array) }));
  });

  it("se a cópia de segurança falhar, NÃO restaura", async () => {
    const { deps } = fakeStore();
    deps.setDoc.mockRejectedValue(new Error("rede"));
    const apply = vi.fn();
    await expect(restoreWithSafety({ db: {}, appId: "app", currentData: withTx(2), restoredData: withTx(5), reason: "arquivo", apply, now, deps })).rejects.toThrow("rede");
    expect(apply).not.toHaveBeenCalled();
  });

  it("dados atuais vazios: restaura sem criar cópia de segurança", async () => {
    const { deps } = fakeStore();
    const apply = vi.fn();
    await restoreWithSafety({ db: {}, appId: "app", currentData: { ...DEFAULT_STATE }, restoredData: withTx(5), reason: "arquivo", apply, now, deps });
    expect(deps.setDoc).not.toHaveBeenCalled();
    expect(apply).toHaveBeenCalledTimes(1);
  });
});

describe("cópias grandes (em partes)", () => {
  const big = () => ({ ...DEFAULT_STATE, transactions: Array.from({ length: 4000 }, (_, i) => ({ id: "t" + i, description: "Mercado do mês " + i })) });

  it("cópia de segurança de dados grandes é gravada em partes", async () => {
    const { store, deps } = fakeStore();
    const id = await saveSafetyCopy({ db: {}, appId: "app", data: big(), reason: "volta", now, deps });
    expect(store.get(`${BASE}/${id}`).chunked).toBe(true);
    expect(store.has(`${BASE}/${id}__p0`)).toBe(true);
  });

  it("a listagem não confunde partes com cópias diárias e 'load' reconstrói os dados", async () => {
    const { store, deps } = fakeStore();
    const { writeBackupDoc } = await import("./backupDocs");
    await writeBackupDoc({ db: {}, appId: "app", id: "2026-12-11", fields: { date: "2026-12-11", savedAt: "x" }, data: big(), deps });
    expect([...store.keys()].some((k) => k.endsWith("2026-12-11__p0"))).toBe(true);
    const list = await listDailyBackups({ db: {}, appId: "app", deps });
    expect(list.map((b) => b.date)).toEqual(["2026-12-11"]);
    expect(list[0].transactions).toBe(4000);
    const data = await list[0].load();
    expect(data.transactions).toHaveLength(4000);
  });

  it("cópia antiga (sem contagens, data direto) continua listando e carregando", async () => {
    const { deps } = fakeStore({ [`${BASE}/2026-01-02`]: { date: "2026-01-02", data: withTx(3) } });
    const list = await listDailyBackups({ db: {}, appId: "app", deps });
    expect(list[0].transactions).toBe(3);
    expect((await list[0].load()).transactions).toHaveLength(3);
  });
});

describe("latestDailyBackupDate", () => {
  it("devolve a data da cópia diária mais nova, ignorando cópias de segurança e partes", async () => {
    const { deps } = fakeStore({
      [`${BASE}/2026-12-10`]: { date: "2026-12-10" },
      [`${BASE}/2026-12-16`]: { date: "2026-12-16" },
      [`${BASE}/2026-12-12`]: { date: "2026-12-12" },
      [`${BASE}/antes-arquivo-2026-12-17T10-00-00-000Z`]: { kind: "safety" },
      [`${BASE}/2026-12-16.parte-1`]: { part: 1 },
    });
    expect(await latestDailyBackupDate({ db: {}, appId: "app", deps })).toBe("2026-12-16");
  });
  it("sem nenhuma cópia diária devolve null", async () => {
    const { deps } = fakeStore({ [`${BASE}/antes-x`]: { kind: "safety" } });
    expect(await latestDailyBackupDate({ db: {}, appId: "app", deps })).toBeNull();
  });
});
