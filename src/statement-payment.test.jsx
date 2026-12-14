import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "./test/fixtures";
import ModalRouter from "./forms/ModalRouter";

function fatura(payments = []) {
  const d = sampleData();
  d.cardPurchases[0] = { ...d.cardPurchases[0], totalAmount: 1000, installments: 1 };
  d.statementPayments = payments;
  return d;
}
const pay = (id, amount, date = "2026-12-10") => ({ id, cardId: "c1", month: "2026-12", date, amount });

function open(data, modal = { type: "statementPayment", cardId: "c1", month: "2026-12" }) {
  const f = { onClose: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), removeItem: vi.fn(), setData: vi.fn(), showToast: vi.fn() };
  render(<ModalRouter modal={modal} data={data} month="2026-12" profileFilter="all" {...f} />);
  return f;
}
const valor = () => screen.getByLabelText(/Valor/);
const dia = () => screen.getByLabelText(/Data do pagamento/);

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-12T15:00:00Z")); });
afterEach(() => vi.useRealTimers());

describe("Modal de pagamento da fatura", () => {
  it("abre com o que falta e a data de hoje", () => {
    open(fatura([pay("a", 400)]));
    expect(valor().value).toBe("600");
    expect(dia().value).toBe("2026-12-12");
  });

  it("'Pagar parte' abre com o valor em branco", () => {
    open(fatura([pay("a", 400)]), { type: "statementPayment", cardId: "c1", month: "2026-12", blank: true });
    expect(valor().value).toBe("");
  });

  it("salva um pagamento com o valor e a data escolhidos", () => {
    const f = open(fatura());
    fireEvent.change(valor(), { target: { value: "400" } });
    fireEvent.change(dia(), { target: { value: "2026-12-10" } });
    fireEvent.click(screen.getByText("Registrar pagamento"));
    expect(f.addItem).toHaveBeenCalledWith("statementPayments", { cardId: "c1", month: "2026-12", date: "2026-12-10", amount: 400 });
    expect(f.onClose).toHaveBeenCalled();
  });

  it("recusa valor acima do que falta e não grava", () => {
    const f = open(fatura([pay("a", 400)]));
    fireEvent.change(valor(), { target: { value: "600.01" } });
    fireEvent.click(screen.getByText("Registrar pagamento"));
    expect(f.addItem).not.toHaveBeenCalled();
    expect(f.onClose).not.toHaveBeenCalled();
    expect(f.showToast.mock.calls[0][0]).toMatch(/passa do que falta/);
  });

  it("recusa data inválida e valor com 3 casas", () => {
    const f = open(fatura());
    fireEvent.change(dia(), { target: { value: "" } });
    fireEvent.click(screen.getByText("Registrar pagamento"));
    expect(f.showToast.mock.calls[0][0]).toMatch(/Data inválida/);
    fireEvent.change(dia(), { target: { value: "2026-12-10" } });
    fireEvent.change(valor(), { target: { value: "10.005" } });
    fireEvent.click(screen.getByText("Registrar pagamento"));
    expect(f.showToast.mock.calls[1][0]).toMatch(/Valor inválido/);
    expect(f.addItem).not.toHaveBeenCalled();
  });

  it("editar mostra o valor do pagamento e atualiza sem contá-lo como já pago", () => {
    const item = pay("a", 400);
    const f = open(fatura([item]), { type: "statementPayment", cardId: "c1", month: "2026-12", item });
    expect(valor().value).toBe("400");
    expect(dia().value).toBe("2026-12-10");
    fireEvent.change(valor(), { target: { value: "1000" } });
    fireEvent.click(screen.getByText("Salvar"));
    expect(f.updateItem).toHaveBeenCalledWith("statementPayments", "a", { date: "2026-12-10", amount: 1000 });
    expect(f.addItem).not.toHaveBeenCalled();
  });

  it("fatura já marcada como paga: avisa e não grava", () => {
    const d = fatura(); d.paidStatements = { "c1-2026-12": true };
    const f = open(d);
    fireEvent.click(screen.getByText("Registrar pagamento"));
    expect(f.showToast.mock.calls[0][0]).toMatch(/já está paga/);
    expect(f.addItem).not.toHaveBeenCalled();
  });
});
