import { describe, it, expect, vi } from "vitest";
import { createCloudStore } from "./cloudStore";
import { createFakeFirestore } from "./fakeFirestore";

function setup() {
  const fake = createFakeFirestore();
  const store = createCloudStore({ db: fake.db, appId: "app", deps: fake.deps });
  return { fake, store };
}
const op = (docId, key, value) => ({ docId, path: ["items", key], value });

describe("cloudStore.commit", () => {
  it("900 operações usam 3 lotes", async () => {
    const { fake, store } = setup();
    const ops = Array.from({ length: 900 }, (_, i) => op("list-goals", `g${i}`, { id: `g${i}` }));
    await store.commit(ops);
    expect(fake.stats.commits).toBe(3);
    expect(Object.keys(fake.docs.get("list-goals").items)).toHaveLength(900);
  });

  it("dois aparelhos em itens diferentes do mesmo mês: os dois ficam", async () => {
    const { fake, store } = setup();
    await store.commit([op("tx-2026-12", "a", { id: "a", amount: 1 })]);
    fake.remoteSet("tx-2026-12", ["items", "b"], { id: "b", amount: 2 });
    await store.commit([op("tx-2026-12", "c", { id: "c", amount: 3 })]);
    expect(Object.keys(fake.docs.get("tx-2026-12").items).sort()).toEqual(["a", "b", "c"]);
  });

  it("mesmo item: vale o último", async () => {
    const { fake, store } = setup();
    await store.commit([op("tx-2026-12", "a", { id: "a", amount: 1 })]);
    fake.remoteSet("tx-2026-12", ["items", "a"], { id: "a", amount: 2 });
    await store.commit([op("tx-2026-12", "a", { id: "a", amount: 3 })]);
    expect(fake.docs.get("tx-2026-12").items.a.amount).toBe(3);
  });

  it("remover item não toca nos outros", async () => {
    const { fake, store } = setup();
    await store.commit([op("list-goals", "g1", { id: "g1" }), op("list-goals", "g2", { id: "g2" })]);
    await store.commit([{ docId: "list-goals", path: ["items", "g1"], remove: true }]);
    expect(Object.keys(fake.docs.get("list-goals").items)).toEqual(["g2"]);
  });

  it("campos de core são gravados e removidos pelo caminho fields", async () => {
    const { fake, store } = setup();
    await store.commit([{ docId: "core", path: ["fields", "settings"], value: { x: 1 } }]);
    expect(fake.docs.get("core").fields.settings).toEqual({ x: 1 });
    await store.commit([{ docId: "core", path: ["fields", "settings"], remove: true }]);
    expect(fake.docs.get("core").fields).toEqual({});
  });

  it("sem operações não grava nada", async () => {
    const { fake, store } = setup();
    await store.commit([]);
    expect(fake.stats.commits).toBe(0);
  });
});

describe("cloudStore leitura", () => {
  it("readMarker devolve null sem marcador e o conteúdo com marcador", async () => {
    const { fake, store } = setup();
    expect(await store.readMarker()).toBeNull();
    fake.seed("meta", { version: 2 });
    expect(await store.readMarker()).toEqual({ version: 2 });
  });

  it("readMarker com falha de rede rejeita (não vira null)", async () => {
    const { fake, store } = setup();
    fake.offline = true;
    await expect(store.readMarker()).rejects.toMatchObject({ code: "unavailable" });
  });

  it("loadAll devolve um Map com os documentos do servidor", async () => {
    const { fake, store } = setup();
    fake.seed("core", { fields: { a: 1 } });
    fake.seed("list-goals", { items: {} });
    const docs = await store.loadAll();
    expect([...docs.keys()].sort()).toEqual(["core", "list-goals"]);
    expect(docs.get("core")).toEqual({ fields: { a: 1 } });
  });
});

describe("cloudStore.subscribe", () => {
  it("entrega mudanças por documento e marca a gravação local como pendente", async () => {
    const { fake, store } = setup();
    fake.seed("core", { fields: { a: 1 } });
    const calls = [];
    const stop = store.subscribe({ onChanges: (c, info) => calls.push({ c, info }), onError: vi.fn() });
    expect(calls[0].c).toEqual([{ docId: "core", content: { fields: { a: 1 } }, removed: false }]);
    await store.commit([op("list-goals", "g1", { id: "g1" })]);
    const last = calls[calls.length - 1];
    expect(last.info.hasPendingWrites).toBe(true);
    expect(last.c[0]).toMatchObject({ docId: "list-goals", removed: false });
    fake.remoteSet("list-goals", ["items", "g2"], { id: "g2" });
    expect(calls[calls.length - 1].info.hasPendingWrites).toBe(false);
    stop();
    fake.remoteSet("list-goals", ["items", "g3"], { id: "g3" });
    expect(calls.length).toBe(3);
  });
});
