import { describe, it, expect } from "vitest";
import { diffItems, applyUndo, createUndoStack } from "./undo";
import { sampleData } from "../test/fixtures";

describe("diffItems", () => {
  it("acha o lançamento removido", () => {
    const a = sampleData();
    const b = { ...a, transactions: [] };
    const { removed } = diffItems(a, b);
    expect(removed).toEqual([{ kind: "transactions", key: "t1", item: a.transactions[0] }]);
  });

  it("não considera edição nem item novo como remoção", () => {
    const a = sampleData();
    const b = { ...a, goals: [{ ...a.goals[0], currentAmount: 2 }, { ...a.goals[0], id: "g2" }] };
    expect(diffItems(a, b).removed).toEqual([]);
  });

  it("usa o mês como chave no histórico de patrimônio", () => {
    const a = { ...sampleData(), netWorthHistory: [{ month: "2026-11", total: 1, byProfile: {} }] };
    const b = { ...a, netWorthHistory: [] };
    expect(diffItems(a, b).removed[0]).toMatchObject({ kind: "netWorthHistory", key: "2026-11" });
  });
});

describe("applyUndo", () => {
  it("reinsere só o item apagado e preserva edição feita depois em outro item", () => {
    const a = sampleData();
    const apagado = diffItems(a, { ...a, transactions: [] }).removed;
    const depois = { ...a, transactions: [], goals: [{ ...a.goals[0], currentAmount: 777 }] };
    const out = applyUndo(depois, apagado);
    expect(out.transactions).toEqual(a.transactions);
    expect(out.goals[0].currentAmount).toBe(777);
  });

  it("apagar todos os itens é desfeito por completo", () => {
    const a = sampleData();
    const vazio = { ...a, transactions: [], cards: [], cardPurchases: [], investments: [], goals: [] };
    const out = applyUndo(vazio, diffItems(a, vazio).removed);
    for (const k of ["transactions", "cards", "cardPurchases", "investments", "goals"]) expect(out[k]).toEqual(a[k]);
  });

  it("não duplica um item que já voltou", () => {
    const a = sampleData();
    const removed = diffItems(a, { ...a, transactions: [] }).removed;
    expect(applyUndo(a, removed).transactions).toHaveLength(1);
  });

  it("não altera o objeto de entrada", () => {
    const a = sampleData();
    const vazio = { ...a, transactions: [] };
    applyUndo(vazio, diffItems(a, vazio).removed);
    expect(vazio.transactions).toEqual([]);
  });
});

describe("createUndoStack", () => {
  it("respeita o limite de 10 e devolve do mais novo para o mais antigo", () => {
    const s = createUndoStack(10);
    for (let i = 0; i < 12; i++) s.push(i);
    expect(s.size).toBe(10);
    expect(s.pop()).toBe(11);
    expect(s.size).toBe(9);
  });

  it("pilha vazia devolve undefined", () => {
    expect(createUndoStack().pop()).toBeUndefined();
  });
});
