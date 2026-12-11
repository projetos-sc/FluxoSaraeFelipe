import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const h = vi.hoisted(() => ({ snap: null, opts: null, setDoc: vi.fn(async () => {}), getDoc: vi.fn(), getDocFromServer: vi.fn() }));

vi.mock("firebase/firestore", () => ({
  doc: (_db, ...p) => ({ path: p.join("/") }),
  setDoc: h.setDoc,
  getDoc: h.getDoc,
  getDocFromServer: h.getDocFromServer,
  onSnapshot: vi.fn((ref, ...rest) => {
    const opts = typeof rest[0] === "function" ? null : rest.shift();
    h.opts = opts; h.snap = { ok: rest[0] };
    return () => {};
  }),
}));
vi.mock("../firebase", () => ({ db: { id: "d" }, appId: "app", LEGACY_APP_IDS: [] }));

import { useLegacyData } from "./useLegacyData";
import { sampleData } from "../../test/fixtures";

const serverDoc = () => ({ exists: () => true, data: () => sampleData(), metadata: { fromCache: false } });
const savesTo = () => h.setDoc.mock.calls.filter(([ref]) => /finances\/shared_state$/.test(ref.path));

async function ready() {
  const showToast = vi.fn();
  const hook = renderHook(() => useLegacyData({ user: { uid: "u1" }, enabled: true, showToast }));
  await act(async () => { h.snap.ok(serverDoc()); });
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  expect(hook.result.current.ready).toBe(true);
  return { ...hook, showToast };
}
const edit = (result) => act(() => result.current.setData((p) => ({ ...p, profiles: p.profiles.map((x, i) => (i === 0 ? { ...x, name: "Editado" } : x)) })));

let reload;
beforeEach(() => {
  vi.useFakeTimers();
  h.setDoc.mockClear(); h.getDoc.mockReset(); h.getDocFromServer.mockReset();
  h.getDoc.mockResolvedValue({ exists: () => false });
  reload = vi.fn();
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, reload } });
});
afterEach(() => vi.useRealTimers());

describe("useLegacyData: aparelho que ficou no formato antigo", () => {
  it("sem marcador do formato novo, o salvamento normal continua gravando", async () => {
    h.getDocFromServer.mockResolvedValue({ exists: () => false });
    const { result } = await ready();
    edit(result);
    await act(async () => { await vi.advanceTimersByTimeAsync(1200); });
    expect(savesTo().length).toBe(1);
  });

  it("com o marcador do formato novo presente, NÃO grava no documento antigo e recarrega", async () => {
    h.getDocFromServer.mockResolvedValue({ exists: () => true });
    const { result, showToast } = await ready();
    edit(result);
    await act(async () => { await vi.advanceTimersByTimeAsync(1200); });
    expect(savesTo().length).toBe(0);
    expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/formato novo/));
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("sem conseguir conferir o marcador (sem rede), NÃO grava e mostra erro", async () => {
    h.getDocFromServer.mockRejectedValue(new Error("offline"));
    const { result } = await ready();
    edit(result);
    await act(async () => { await vi.advanceTimersByTimeAsync(1200); });
    expect(savesTo().length).toBe(0);
    expect(result.current.syncStatus).toBe("error");
  });
});

describe("useLegacyData: cache do Firestore", () => {
  const cached = () => ({ ...serverDoc(), metadata: { fromCache: true } });

  it("pede também as mudanças de metadados (senão a confirmação do servidor pode nunca chegar)", async () => {
    await ready();
    expect(h.opts).toMatchObject({ includeMetadataChanges: true });
  });

  it("cache com o documento e depois o servidor com os MESMOS dados: carrega (não fica preso)", async () => {
    const showToast = vi.fn();
    const hook = renderHook(() => useLegacyData({ user: { uid: "u1" }, enabled: true, showToast }));
    await act(async () => { h.snap.ok(cached()); });
    expect(hook.result.current.ready).toBe(false);
    await act(async () => { h.snap.ok(serverDoc()); });
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(hook.result.current.ready).toBe(true);
    expect(hook.result.current.loadError).toBe(false);
  });

  it("evento só de metadados (mesmos dados, de novo) não recarrega nem grava nada", async () => {
    h.getDocFromServer.mockResolvedValue({ exists: () => false });
    const { result } = await ready();
    const antes = result.current.data;
    await act(async () => { h.snap.ok(serverDoc()); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(result.current.data).toBe(antes);
    expect(savesTo().length).toBe(0);
  });
});
