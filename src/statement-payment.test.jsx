import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "./test/fixtures";
import ModalRouter from "./forms/ModalRouter";
import { todayStr } from "./lib/dates";

const MONTH = "2026-12";
const dataWith = (payments = []) => ({
  ...sampleData(),
  cardPurchases: [{ id: "cp1", cardId: "c1", profileKey: "p1", description: "Geladeira", category: "Compras", totalAmount: 1000, installments: 1, purchaseDate: "2026-12-01" }],
  statementPayments: payments,
});

function open(modalExtra = {}, data = dataWith()) {
  const fns = { onClose: vi.fn(), setData: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), removeItem: vi.fn(), showToast: vi.fn() };
  render(<ModalRouter modal={{ type: "statementPayment", cardId: "c1", month: MONTH, ...modalExtra }} data={data} month={MONTH} profileFilter="all" {...fns} />);
  return fns;
}
const valor = () => screen.getByLabelText("Valor (R$)");
const dia = () => screen.getByLabelText("Data do pagamento");
const change = (el, value) => fireEvent.change(el, { target: { value } });

describe("modal de pagamento de fatura", () => {
  it("abre com o valor igual ao que falta e a data de hoje", () => {
    open({}, dataWith([{ id: "sp1", cardId: "c1", month: MONTH, date: "2026-12-05", amount: 400 }]));
    expect(screen.getByText("Pagamento de Fatura")).toBeTruthy();
    expect(valor().value).toBe("600");
    expect(dia().value).toBe(todayStr());
    expect(screen.getByRole("button", { name: "Registrar pagamento" })).toBeTruthy();
  });

  it("'Pagar parte' abre com o valor em branco e a data de hoje", () => {
    open({ type: "statementPayment", cardId: "c1", month: MONTH, blank: true }, dataWith([{ id: "sp1", cardId: "c1", month: MONTH, date: "2026-12-05", amount: 400 }]));
    expect(valor().value).toBe("");
    expect(dia().value).toBe(todayStr());
  });

  it("salva com o valor e a data digitados", () => {
    const f = open();
    change(valor(), "400");
    change(dia(), "2026-12-20");
    fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
    expect(f.addItem).toHaveBeenCalledWith("statementPayments", { cardId: "c1", month: MONTH, date: "2026-12-20", amount: 400 });
    expect(f.showToast).toHaveBeenCalled();
    expect(f.onClose).toHaveBeenCalled();
  });

  it("valor acima do que falta mostra o erro e não grava", () => {
    const f = open({}, dataWith([{ id: "sp1", cardId: "c1", month: MONTH, date: "2026-12-05", amount: 400 }]));
    change(valor(), "600.01");
    fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
    expect(screen.getByRole("alert").textContent).toMatch(/O valor passa do que falta na fatura \(R\$ 600,00\)/);
    expect(f.addItem).not.toHaveBeenCalled();
    expect(f.onClose).not.toHaveBeenCalled();
  });

  it("valor zero é recusado", () => {
    const f = open();
    change(valor(), "0");
    fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
    expect(screen.getByRole("alert").textContent).toBe("Valor inválido");
    expect(f.addItem).not.toHaveBeenCalled();
  });

  it("data vazia é recusada", () => {
    const f = open();
    change(dia(), "");
    fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
    expect(screen.getByRole("alert").textContent).toBe("Data inválida");
    expect(f.addItem).not.toHaveBeenCalled();
  });

  it("editar abre com os valores do pagamento e chama updateItem ignorando o próprio pagamento", () => {
    const item = { id: "sp1", cardId: "c1", month: MONTH, date: "2026-12-05", amount: 400 };
    const f = open({ item }, dataWith([item]));
    expect(valor().value).toBe("400");
    expect(dia().value).toBe("2026-12-05");
    change(valor(), "1000");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(f.updateItem).toHaveBeenCalledWith("statementPayments", "sp1", { cardId: "c1", month: MONTH, date: "2026-12-05", amount: 1000 });
    expect(f.addItem).not.toHaveBeenCalled();
    expect(f.onClose).toHaveBeenCalled();
  });
});
