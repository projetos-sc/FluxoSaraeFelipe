import { describe, it, expect, vi } from "vitest";
import { runDailyBackup, BACKUP_KEEP } from "./dailyBackup";
import { DEFAULT_STATE } from "../dataConfig";

// Firestore falso em memória: caminho -> documento
function fakeStore(initial = {}) {
  const store = new Map(Object.entries(initial));
  const deps = {
    doc: (_db, ...segs) => ({ path: segs.join("/") }),
    collection: (_db, ...segs) => ({ path: segs.join("/") }),
    getDoc: vi.fn(async (ref) => ({ exists: () => store.has(ref.path), data: () => store.get(ref.path) })),
    setDoc: vi.fn(async (ref, value) => { store.set(ref.path, value); }),
    getDocs: vi.fn(async (col) => ({
      docs: [...store.keys()].filter((k) => k.startsWith(col.path + "/")).map((k) => ({ id: k.slice(col.path.length + 1), data: () => store.get(k) })),
    })),
    deleteDoc: vi.fn(async (ref) => { store.delete(ref.path); }),
  };
  return { store, deps };
}
const BASE = "artifacts/app/public/data/backups";
const withData = () => ({ ...DEFAULT_STATE, transactions: [{ id: "t1", description: "Mercado", amount: 10 }] });
const day = (n) => `2026-11-${String(n).padStart(2, "0")}`;

describe("runDailyBackup", () => {
  it("grava a cópia do dia com data e dados", async () => {
    const { store, deps } = fakeStore();
    const r = await runDailyBackup({ db: {}, appId: "app", data: withData(), today: "2026-12-12", deps });
    expect(r.status).toBe("saved");
    const saved = store.get(`${BASE}/2026-12-12`);
    expect(saved.date).toBe("2026-12-12");
    expect(saved.data.transactions).toHaveLength(1);
    expect(typeof saved.savedAt).toBe("string");
  });

  it("não sobrescreve a cópia que já existe no dia", async () => {
    const { store, deps } = fakeStore({ [`${BASE}/2026-12-12`]: { date: "2026-12-12", data: { marcador: "primeira" } } });
    const r = await runDailyBackup({ db: {}, appId: "app", data: withData(), today: "2026-12-12", deps });
    expect(r.status).toBe("already");
    expect(deps.setDoc).not.toHaveBeenCalled();
    expect(store.get(`${BASE}/2026-12-12`).data.marcador).toBe("primeira");
  });

  it("dados vazios não viram backup", async () => {
    const { deps } = fakeStore();
    const r = await runDailyBackup({ db: {}, appId: "app", data: { ...DEFAULT_STATE }, today: "2026-12-12", deps });
    expect(r.status).toBe("skipped-empty");
    expect(deps.setDoc).not.toHaveBeenCalled();
  });

  it("mantém só os 30 mais recentes e apaga os mais antigos", async () => {
    const initial = {};
    for (let n = 1; n <= 30; n++) initial[`${BASE}/${day(n)}`] = { date: day(n) };
    const { store, deps } = fakeStore(initial);
    const r = await runDailyBackup({ db: {}, appId: "app", data: withData(), today: "2026-12-12", deps });
    expect(BACKUP_KEEP).toBe(30);
    expect(r.deleted).toBe(1);
    expect(store.size).toBe(30);
    expect(store.has(`${BASE}/2026-11-01`)).toBe(false);
    expect(store.has(`${BASE}/2026-12-12`)).toBe(true);
  });

  it("ignora documentos que não são datas na hora de apagar", async () => {
    const initial = { [`${BASE}/anotacao`]: { x: 1 } };
    for (let n = 1; n <= 30; n++) initial[`${BASE}/${day(n)}`] = { date: day(n) };
    const { store, deps } = fakeStore(initial);
    await runDailyBackup({ db: {}, appId: "app", data: withData(), today: "2026-12-12", deps });
    expect(store.has(`${BASE}/anotacao`)).toBe(true);
  });

  it("se a listagem falhar, não apaga nada e a cópia do dia fica salva", async () => {
    const { store, deps } = fakeStore();
    deps.getDocs.mockRejectedValue(new Error("rede"));
    const r = await runDailyBackup({ db: {}, appId: "app", data: withData(), today: "2026-12-12", deps });
    expect(r.status).toBe("saved");
    expect(deps.deleteDoc).not.toHaveBeenCalled();
    expect(store.has(`${BASE}/2026-12-12`)).toBe(true);
  });

  it("dados grandes viram cópia em partes, e a limpeza dos 30 dias remove também as partes", async () => {
    const big = { ...DEFAULT_STATE, transactions: Array.from({ length: 4000 }, (_, i) => ({ id: "t" + i, description: "Mercado do mês " + i, amount: i })) };
    const { store, deps } = fakeStore({
      [`${BASE}/${day(1)}`]: { chunked: true, parts: 2, date: day(1) },
      [`${BASE}/${day(1)}__p0`]: { index: 0, text: "a" },
      [`${BASE}/${day(1)}__p1`]: { index: 1, text: "b" },
      [`${BASE}/${day(2)}`]: { date: day(2), data: withData() },
    });
    const r = await runDailyBackup({ db: {}, appId: "app", data: big, today: "2026-12-12", deps, keep: 2 });
    expect(r.status).toBe("saved");
    const today = store.get(`${BASE}/2026-12-12`);
    expect(today.chunked).toBe(true);
    expect(today.parts).toBeGreaterThanOrEqual(2);
    expect(store.has(`${BASE}/2026-12-12__p0`)).toBe(true);
    // a cópia mais antiga (e suas partes) saiu; as outras ficaram
    expect(store.has(`${BASE}/${day(1)}`)).toBe(false);
    expect(store.has(`${BASE}/${day(1)}__p0`)).toBe(false);
    expect(store.has(`${BASE}/${day(1)}__p1`)).toBe(false);
    expect(store.has(`${BASE}/${day(2)}`)).toBe(true);
  });
});
