import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  initializeFirestore: vi.fn(),
  getFirestore: vi.fn(() => ({ kind: "simples" })),
  persistentLocalCache: vi.fn((o) => ({ kind: "persistente", o })),
  persistentMultipleTabManager: vi.fn(() => ({ kind: "multi" })),
  terminate: vi.fn(async () => {}),
  clearIndexedDbPersistence: vi.fn(async () => {}),
}));

vi.mock("firebase/app", () => ({ initializeApp: vi.fn(() => ({ app: true })) }));
vi.mock("firebase/auth", () => ({ getAuth: vi.fn(() => ({ auth: true })) }));
vi.mock("firebase/firestore", () => m);

async function load() {
  vi.resetModules();
  return import("./firebase");
}

beforeEach(() => Object.values(m).forEach((f) => f.mockClear()));

describe("firebase: cache local persistente", () => {
  it("usa cache persistente com várias abas", async () => {
    m.initializeFirestore.mockReturnValue({ kind: "persistente-db" });
    const f = await load();
    expect(m.persistentMultipleTabManager).toHaveBeenCalled();
    expect(m.initializeFirestore).toHaveBeenCalledWith({ app: true }, { localCache: expect.objectContaining({ kind: "persistente" }) });
    expect(f.db).toEqual({ kind: "persistente-db" });
    expect(f.persistentCache).toBe(true);
  });

  it("se o cache persistente não puder ser criado, cai para o simples e não derruba o app", async () => {
    m.initializeFirestore.mockImplementation(() => { throw new Error("sem IndexedDB"); });
    const f = await load();
    expect(f.db).toEqual({ kind: "simples" });
    expect(f.persistentCache).toBe(false);
    expect(f.auth).toEqual({ auth: true });
  });

  it("clearFirestoreCache encerra o Firestore e apaga o cache do aparelho", async () => {
    m.initializeFirestore.mockReturnValue({ kind: "persistente-db" });
    const f = await load();
    await expect(f.clearFirestoreCache()).resolves.toBe(true);
    expect(m.terminate).toHaveBeenCalled();
    expect(m.clearIndexedDbPersistence).toHaveBeenCalled();
  });

  it("se apagar o cache falhar depois de encerrar o Firestore, ainda devolve true (a página precisa recarregar)", async () => {
    m.initializeFirestore.mockReturnValue({ kind: "persistente-db" });
    m.clearIndexedDbPersistence.mockRejectedValueOnce(new Error("outra aba aberta"));
    const f = await load();
    await expect(f.clearFirestoreCache()).resolves.toBe(true);
    expect(m.terminate).toHaveBeenCalled();
  });

  it("se nem encerrar o Firestore for possível, devolve false (nada a recarregar)", async () => {
    m.initializeFirestore.mockReturnValue({ kind: "persistente-db" });
    m.terminate.mockRejectedValueOnce(new Error("x"));
    const f = await load();
    await expect(f.clearFirestoreCache()).resolves.toBe(false);
  });

  it("clearFirestoreCache não faz nada sem cache persistente", async () => {
    m.initializeFirestore.mockImplementation(() => { throw new Error("x"); });
    const f = await load();
    await expect(f.clearFirestoreCache()).resolves.toBe(false);
    expect(m.terminate).not.toHaveBeenCalled();
  });
});
