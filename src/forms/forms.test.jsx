import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "../test/fixtures";
import ModalRouter from "./ModalRouter";

function open(modal) {
  const data = sampleData();
  const fns = { onClose: vi.fn(), setData: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), removeItem: vi.fn(), showToast: vi.fn() };
  render(<ModalRouter modal={modal} data={data} month="2026-12" profileFilter="all" {...fns} />);
  return { data, ...fns };
}

describe("ModalRouter abre cada formulário", () => {
  it.each([
    [{ type: "transaction" }, "Novo Lançamento"],
    [{ type: "card" }, "Novo Cartão"],
    [{ type: "cardPurchase" }, "Compra no Cartão"],
    [{ type: "investment" }, "Novo Investimento"],
    [{ type: "goal" }, "Novo Objetivo"],
  ])("%j mostra %s", (modal, title) => {
    open(modal);
    expect(screen.getByText(title)).toBeTruthy();
  });

  it("ajuste de meta mostra o nome da meta", () => {
    const data = sampleData();
    open({ type: "goalAdjust", item: data.goals[0], direction: "add" });
    expect(screen.getByText("Guardar em Viagem")).toBeTruthy();
  });
});
