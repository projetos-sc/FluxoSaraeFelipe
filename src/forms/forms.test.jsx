import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "../test/fixtures";
import ModalRouter from "./ModalRouter";
import PinLockScreen from "../screens/PinLockScreen";
import { fmtMonthLabel } from "../lib/format";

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

describe("Compra no cartão: data da compra", () => {
  const setup = (modal, month = "2020-05") => {
    const data = sampleData();
    const fns = { onClose: vi.fn(), setData: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), removeItem: vi.fn(), showToast: vi.fn() };
    render(<ModalRouter modal={modal} data={data} month={month} profileFilter="all" {...fns} />);
    return { data, ...fns };
  };
  const fill = (total) => {
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Notebook" } });
    fireEvent.change(screen.getByLabelText("Valor Total (R$)"), { target: { value: total } });
  };

  it("compra nova em mês passado abre no dia 1 daquele mês", () => {
    setup({ type: "cardPurchase" });
    expect(screen.getByLabelText("Data da compra").value).toBe("2020-05-01");
  });
  it("editar mantém a data original mesmo olhando outro mês", () => {
    const data = sampleData();
    const { updateItem } = setup({ type: "cardPurchase", item: { ...data.cardPurchases[0], purchaseDate: "2026-09-14" } }, "2026-12");
    fireEvent.click(screen.getByText("Lançar na Fatura"));
    expect(updateItem).toHaveBeenCalledWith("cardPurchases", "cp1", expect.objectContaining({ purchaseDate: "2026-09-14" }));
  });
  it("grava a data escolhida e avisa em que fatura caiu (fechamento dia 5)", () => {
    const { addItem, showToast } = setup({ type: "cardPurchase" });
    fill("100");
    fireEvent.change(screen.getByLabelText("Data da compra"), { target: { value: "2026-11-20" } });
    fireEvent.click(screen.getByText("Lançar na Fatura"));
    expect(addItem).toHaveBeenCalledWith("cardPurchases", expect.objectContaining({ purchaseDate: "2026-11-20", totalAmount: 100 }));
    expect(showToast).toHaveBeenCalledWith(`Compra lançada na fatura de ${fmtMonthLabel("2026-12")}`);
  });
  it("sem data válida não grava", () => {
    const { addItem, showToast } = setup({ type: "cardPurchase" });
    fill("100");
    fireEvent.change(screen.getByLabelText("Data da compra"), { target: { value: "" } });
    fireEvent.click(screen.getByText("Lançar na Fatura"));
    expect(addItem).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalled();
  });
});
