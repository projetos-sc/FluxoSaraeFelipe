import { describe, it, expect, vi } from "vitest";
import { rollbackToLegacy } from "./rollback";
import { createFakeFirestore } from "./fakeFirestore";
import { sampleData } from "../../test/fixtures";

function setup() {
  const fake = createFakeFirestore();
  fake.seed("meta", { version: 2 });
  const order = [];
  const saveSafetyCopy = vi.fn(async () => { order.push("copia"); });
  const setDoc = vi.fn(async () => { order.push(`legado@marcador=${fake.docs.has("meta")}`); });
  const doc = (_db, ...p) => ({ path: p.join("/") });
  const run = () => rollbackToLegacy({ db: fake.db, appId: "app", currentData: sampleData(), deps: { cloudDeps: fake.deps, saveSafetyCopy, setDoc, doc } });
  return { fake, order, saveSafetyCopy, setDoc, run };
}

describe("rollbackToLegacy", () => {
  it("grava a cópia de segurança antes, depois o documento antigo, e remove o marcador por último", async () => {
    const { fake, order, setDoc, run } = setup();
    await run();
    expect(order).toEqual(["copia", "legado@marcador=true"]);
    expect(setDoc).toHaveBeenCalledWith({ path: "artifacts/app/public/data/finances/shared_state" }, expect.objectContaining({ transactions: expect.any(Array) }));
    expect(fake.docs.has("meta")).toBe(false);
  });

  it("falha na cópia de segurança: nada muda e o marcador permanece", async () => {
    const { fake, saveSafetyCopy, setDoc, run } = setup();
    saveSafetyCopy.mockRejectedValue(new Error("sem rede"));
    await expect(run()).rejects.toThrow("sem rede");
    expect(setDoc).not.toHaveBeenCalled();
    expect(fake.docs.has("meta")).toBe(true);
  });

  it("falha ao gravar o documento antigo: o marcador permanece", async () => {
    const { fake, setDoc, run } = setup();
    setDoc.mockRejectedValue(new Error("negado"));
    await expect(run()).rejects.toThrow("negado");
    expect(fake.docs.has("meta")).toBe(true);
  });

  it("falha ao remover o marcador: avisa (o documento antigo já foi gravado)", async () => {
    const { fake, run } = setup();
    fake.offline = false;
    const f2 = createFakeFirestore();
    f2.seed("meta", { version: 2 });
    const deps = { ...f2.deps, deleteDoc: async () => { throw new Error("nao removeu"); } };
    await expect(rollbackToLegacy({ db: f2.db, appId: "app", currentData: sampleData(), deps: { cloudDeps: deps, saveSafetyCopy: vi.fn(), setDoc: vi.fn(), doc: (_d, ...p) => ({ path: p.join("/") }) } })).rejects.toThrow("nao removeu");
    expect(f2.docs.has("meta")).toBe(true);
  });

  it("guarda uma cópia do documento antigo atual antes de sobrescrevê-lo", async () => {
    const { saveSafetyCopy, setDoc, order } = setup();
    const fake = createFakeFirestore();
    fake.seed("meta", { version: 2 });
    const legado = sampleData();
    legado.transactions[0] = { ...legado.transactions[0], description: "editado por um aparelho antigo" };
    const copias = [];
    const save = vi.fn(async (a) => { copias.push(a.reason); });
    const write = vi.fn(async () => { copias.push("grava-legado"); });
    const doc = (_db, ...p) => ({ path: p.join("/") });
    await rollbackToLegacy({
      db: fake.db, appId: "app", currentData: sampleData(),
      deps: { cloudDeps: fake.deps, saveSafetyCopy: save, setDoc: write, doc, readLegacy: async () => legado },
    });
    expect(copias).toEqual(["volta", "legado-antes-da-volta", "grava-legado"]);
    expect(save.mock.calls[1][0].data.transactions[0].description).toBe("editado por um aparelho antigo");
    expect(saveSafetyCopy).not.toHaveBeenCalled();
    expect(setDoc).not.toHaveBeenCalled();
    expect(order).toEqual([]);
  });

  it("falha ao guardar a cópia do documento antigo: nada é sobrescrito", async () => {
    const fake = createFakeFirestore();
    fake.seed("meta", { version: 2 });
    const save = vi.fn(async (a) => { if (a.reason === "legado-antes-da-volta") throw new Error("sem rede"); });
    const write = vi.fn(async () => {});
    const doc = (_db, ...p) => ({ path: p.join("/") });
    await expect(rollbackToLegacy({
      db: fake.db, appId: "app", currentData: sampleData(),
      deps: { cloudDeps: fake.deps, saveSafetyCopy: save, setDoc: write, doc, readLegacy: async () => sampleData() },
    })).rejects.toThrow("sem rede");
    expect(write).not.toHaveBeenCalled();
    expect(fake.docs.has("meta")).toBe(true);
  });
});
