import { describe, it, expect } from "vitest";
import { useState } from "react";
import { renderHook, act } from "@testing-library/react";
import { useUndo } from "./useUndo";
import { sampleData } from "../test/fixtures";

function useHost(enabled = true) {
  const [data, setData] = useState(sampleData());
  const u = useUndo({ data, setData, enabled });
  return { data, rawSetData: setData, ...u };
}

describe("useUndo", () => {
  it("apagar o ÚNICO lançamento funciona e oferece Desfazer", () => {
    const { result } = renderHook(() => useHost());
    act(() => result.current.trackedSetData((p) => ({ ...p, transactions: [] })));
    expect(result.current.data.transactions).toEqual([]);
    expect(result.current.offer).toMatchObject({ count: 1 });
  });

  it("Desfazer traz o item de volta e some a oferta", () => {
    const { result } = renderHook(() => useHost());
    const original = result.current.data.transactions;
    act(() => result.current.trackedSetData((p) => ({ ...p, transactions: [] })));
    act(() => result.current.undo());
    expect(result.current.data.transactions).toEqual(original);
    expect(result.current.offer).toBeNull();
  });

  it("uma edição de outro item feita depois permanece depois de Desfazer", () => {
    const { result } = renderHook(() => useHost());
    act(() => result.current.trackedSetData((p) => ({ ...p, transactions: [] })));
    act(() => result.current.trackedSetData((p) => ({ ...p, goals: p.goals.map((g) => ({ ...g, currentAmount: 777 })) })));
    act(() => result.current.undo());
    expect(result.current.data.transactions).toHaveLength(1);
    expect(result.current.data.goals[0].currentAmount).toBe(777);
  });

  it("apagar vários itens de uma vez conta todos e Desfazer devolve todos", () => {
    const { result } = renderHook(() => useHost());
    const a = result.current.data;
    act(() => result.current.trackedSetData((p) => ({ ...p, transactions: [], cards: [], goals: [], investments: [] })));
    expect(result.current.offer.count).toBe(a.transactions.length + a.cards.length + a.goals.length + a.investments.length);
    act(() => result.current.undo());
    expect(result.current.data.cards).toEqual(a.cards);
    expect(result.current.data.investments).toEqual(a.investments);
  });

  it("remoção que veio de fora (não passou por trackedSetData) não oferece Desfazer", () => {
    const { result } = renderHook(() => useHost());
    act(() => result.current.rawSetData((p) => ({ ...p, transactions: [] })));
    expect(result.current.offer).toBeNull();
  });

  it("editar sem apagar não oferece Desfazer", () => {
    const { result } = renderHook(() => useHost());
    act(() => result.current.trackedSetData((p) => ({ ...p, goals: p.goals.map((g) => ({ ...g, currentAmount: 5 })) })));
    expect(result.current.offer).toBeNull();
  });

  it("desativado (formato antigo): nunca oferece", () => {
    const { result } = renderHook(() => useHost(false));
    act(() => result.current.trackedSetData((p) => ({ ...p, transactions: [] })));
    expect(result.current.offer).toBeNull();
  });

  it("dispensar esconde a oferta mas guarda o histórico", () => {
    const { result } = renderHook(() => useHost());
    act(() => result.current.trackedSetData((p) => ({ ...p, transactions: [] })));
    act(() => result.current.dismiss());
    expect(result.current.offer).toBeNull();
    act(() => result.current.undo());
    expect(result.current.data.transactions).toHaveLength(1);
  });

  it("ação local que não muda nada NÃO faz a remoção seguinte (de outro aparelho) virar Desfazer", () => {
    const { result } = renderHook(() => useHost());
    act(() => result.current.trackedSetData((p) => p)); // ex.: categoria duplicada, devolve o mesmo estado
    act(() => result.current.rawSetData((p) => ({ ...p, transactions: [] }))); // chegada de um snapshot remoto
    expect(result.current.data.transactions).toEqual([]);
    expect(result.current.offer).toBeNull();
  });

  it("remoção local e remoção remota no mesmo ciclo: só a local conta", () => {
    const { result } = renderHook(() => useHost());
    act(() => {
      result.current.trackedSetData((p) => ({ ...p, goals: [] }));
    });
    expect(result.current.offer).toMatchObject({ count: 1 });
    act(() => result.current.rawSetData((p) => ({ ...p, transactions: [] })));
    expect(result.current.offer).toMatchObject({ count: 1 });
  });
});
