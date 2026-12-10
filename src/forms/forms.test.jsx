import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "../test/fixtures";
import ModalRouter from "./ModalRouter";
import PinLockScreen from "../screens/PinLockScreen";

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

describe("PinLockScreen", () => {
  it("PIN errado mostra erro e não desbloqueia", () => {
    const onUnlock = vi.fn();
    render(<PinLockScreen onUnlock={onUnlock} savedPin="1234" setSavedPin={vi.fn()} theme="light" toggleTheme={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText("••••"), { target: { value: "0000" } });
    fireEvent.click(screen.getByText("DESBLOQUEAR PAINEL"));
    expect(screen.getByText("PIN incorreto. Tente novamente.")).toBeTruthy();
    expect(onUnlock).not.toHaveBeenCalled();
  });
  it("PIN certo desbloqueia", () => {
    const onUnlock = vi.fn();
    render(<PinLockScreen onUnlock={onUnlock} savedPin="1234" setSavedPin={vi.fn()} theme="light" toggleTheme={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText("••••"), { target: { value: "1234" } });
    fireEvent.click(screen.getByText("DESBLOQUEAR PAINEL"));
    expect(onUnlock).toHaveBeenCalledTimes(1);
  });
});
