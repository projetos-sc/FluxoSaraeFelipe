import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useCloudData } from "./useCloudData";
import { createFakeFirestore } from "./fakeFirestore";
import { toDocs } from "./schema";
import { sampleData } from "../../test/fixtures";

const USER = { uid: "u1" };

function setup({ seed = true, fromCache = false, onMarkerRemoved } = {}) {
  const fake = createFakeFirestore();
  fake.fromCache = fromCache;
  if (seed) {
    for (const [id, c] of toDocs(sampleData())) fake.seed(id, c);
    fake.seed("meta", { version: 2 });
  }
  const hook = renderHook(({ user }) => useCloudData({ user, db: fake.db, appId: "app", deps: fake.deps, onMarkerRemoved }), { initialProps: { user: USER } });
  return { fake, ...hook };
}
const advance = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const editT1 = (amount) => (prev) => ({ ...prev, transactions: prev.transactions.map((t) => (t.id === "t1" ? { ...t, amount } : t)) });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useCloudData", () => {
  it("carrega os dados da nuvem e fica pronto", async () => {
    const { result } = setup();
    await advance(0);
    expect(result.current.status).toBe("ready");
    expect(result.current.data.transactions[0].id).toBe("t1");
    expect(result.current.data.transactions[0].amount).toBe(5000);
  });

  it("abrir o app não grava nada", async () => {
    const { fake } = setup();
    await advance(2000);
    expect(fake.stats.commits).toBe(0);
  });

  it("editar um lançamento grava 1 operação, em centavos", async () => {
    const { fake, result } = setup();
    await advance(0);
    act(() => result.current.setData(editT1(777)));
    await advance(400);
    expect(fake.stats.ops).toBe(1);
    expect(fake.docs.get("tx-2026-12").items.t1.amount).toBe(77700);
  });

  it("duas edições dentro do tempo viram um lote, e o eco não desfaz nenhuma", async () => {
    const { fake, result } = setup();
    await advance(0);
    act(() => result.current.setData(editT1(10)));
    await advance(100);
    act(() => result.current.setData((prev) => ({ ...prev, goals: [{ ...prev.goals[0], currentAmount: 33 }] })));
    await advance(400);
    expect(fake.stats.commits).toBe(1);
    expect(fake.stats.ops).toBe(2);
    await advance(2000);
    expect(result.current.data.transactions[0].amount).toBe(10);
    expect(result.current.data.goals[0].currentAmount).toBe(33);
  });

  it("mudança remota em outro item aparece sem perder a edição local ainda não gravada", async () => {
    const { fake, result } = setup();
    await advance(0);
    act(() => result.current.setData(editT1(55)));
    act(() => fake.remoteSet("list-goals", ["items", "g9"], { id: "g9", profileKey: "p1", name: "Casa", category: "Outros", targetAmount: 100000, currentAmount: 0 }));
    expect(result.current.data.goals.map((g) => g.id).sort()).toEqual(["g1", "g9"]);
    expect(result.current.data.transactions[0].amount).toBe(55);
    await advance(400);
    expect(fake.docs.get("tx-2026-12").items.t1.amount).toBe(5500);
  });

  it("item local inválido + mudança remota: a tela mantém o que o usuário digitou e avisa o erro", async () => {
    const { fake, result } = setup();
    await advance(0);
    act(() => result.current.setData((prev) => ({
      ...prev,
      transactions: [...prev.transactions.map((t) => (t.id === "t1" ? { ...t, amount: 55 } : t)), { ...prev.transactions[0], id: "t-ruim", date: "" }],
    })));
    act(() => fake.remoteSet("list-goals", ["items", "g9"], { id: "g9", profileKey: "p1", name: "Casa", category: "Outros", targetAmount: 100000, currentAmount: 0 }));
    expect(result.current.data.transactions.map((t) => t.id).sort()).toEqual(["t-ruim", "t1"]);
    expect(result.current.data.transactions.find((t) => t.id === "t1").amount).toBe(55);
    expect(result.current.syncStatus).toBe("error");
    await advance(2000);
    expect(fake.stats.commits).toBe(0);
  });

  it("marcador do formato novo removido por outro aparelho: para de gravar e avisa", async () => {
    const onMarkerRemoved = vi.fn();
    const { fake, result } = setup({ onMarkerRemoved });
    await advance(0);
    act(() => fake.remoteDeleteDoc("meta"));
    expect(onMarkerRemoved).toHaveBeenCalledTimes(1);
    act(() => result.current.setData(editT1(999)));
    await advance(2000);
    expect(fake.stats.commits).toBe(0);
    expect(result.current.syncStatus).toBe("error");
  });

  it("trocar de conta descarta gravação pendente e limpa a tela", async () => {
    const { fake, result, rerender } = setup();
    await advance(0);
    act(() => result.current.setData(editT1(1)));
    rerender({ user: null });
    await advance(2000);
    expect(result.current.data).toBeNull();
    expect(fake.stats.commits).toBe(0);
  });

  it("sem rede e sem cache: não grava nada e vira erro depois de 15 s", async () => {
    const { fake, result } = setup({ seed: false, fromCache: true });
    await advance(0);
    expect(result.current.status).toBe("loading");
    await advance(15000);
    expect(result.current.status).toBe("error");
    expect(fake.stats.commits).toBe(0);
  });

  it("servidor responde sem nenhum dado do formato novo: erro, sem gravar", async () => {
    const { fake, result } = setup({ seed: false });
    await advance(0);
    expect(result.current.status).toBe("error");
    expect(fake.stats.commits).toBe(0);
  });

  it("permission-denied vira 'denied'", async () => {
    const { fake, result } = setup();
    await advance(0);
    act(() => fake.emitError({ code: "permission-denied" }));
    expect(result.current.status).toBe("denied");
  });

  it("falha ao gravar: syncStatus vira error e os dados na tela continuam", async () => {
    const { fake, result } = setup();
    await advance(0);
    fake.offline = true;
    act(() => result.current.setData(editT1(9)));
    await advance(400);
    expect(result.current.syncStatus).toBe("error");
    expect(result.current.data.transactions[0].amount).toBe(9);
  });
});
