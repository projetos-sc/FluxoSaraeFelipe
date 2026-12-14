import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "./test/fixtures";
import CardsTab from "./screens/CardsTab";

const nameOf = (data) => (key) => data.profiles.find((p) => p.key === key)?.name || key;
const pay = (id, amount, date) => ({ id, cardId: "c1", month: "2026-12", date, amount });

function open({ payments = [], paid = false } = {}) {
  const data = sampleData();
  data.cardPurchases[0] = { ...data.cardPurchases[0], totalAmount: 1000, installments: 1 };
  data.statementPayments = payments;
  data.paidStatements = paid ? { "c1-2026-12": true } : {};
  const f = { setModal: vi.fn(), setData: vi.fn(), showToast: vi.fn(), removeItem: vi.fn(), togglePaidStatement: vi.fn() };
  render(<CardsTab data={data} month="2026-12" profileFilter="all" profileName={nameOf(data)} paidStatements={data.paidStatements} {...f} />);
  return f;
}

describe("Cartões: pagamentos da fatura", () => {
  it("sem pagamentos: igual a antes, com os dois botões de pagar", () => {
    open();
    expect(screen.getByText("Marcar como paga")).toBeTruthy();
    expect(screen.getByText("Pagar parte")).toBeTruthy();
    expect(screen.getByText("Pagar o resto")).toBeTruthy();
    expect(screen.queryByText(/Falta/)).toBeNull();
  });

  it("com pagamento: lista, mostra pago e falta e esconde 'Marcar como paga'", () => {
    open({ payments: [pay("a", 400, "2026-12-10")] });
    expect(screen.getByText(/Pago .*400,00/)).toBeTruthy();
    expect(screen.getByText(/Falta .*600,00/)).toBeTruthy();
    expect(screen.getByText("10/12/2026")).toBeTruthy();
    expect(screen.queryByText("Marcar como paga")).toBeNull();
  });

  it("'Pagar o resto' abre o modal para o cartão e o mês", () => {
    const f = open({ payments: [pay("a", 400, "2026-12-10")] });
    fireEvent.click(screen.getByText("Pagar o resto"));
    expect(f.setModal).toHaveBeenCalledWith({ type: "statementPayment", cardId: "c1", month: "2026-12" });
  });

  it("'Pagar parte' abre o modal com o valor em branco", () => {
    const f = open();
    fireEvent.click(screen.getByText("Pagar parte"));
    expect(f.setModal).toHaveBeenCalledWith({ type: "statementPayment", cardId: "c1", month: "2026-12", blank: true });
  });

  it("clicar na data de um pagamento abre a edição", () => {
    const item = pay("a", 400, "2026-12-10");
    const f = open({ payments: [item] });
    fireEvent.click(screen.getByText("10/12/2026"));
    expect(f.setModal).toHaveBeenCalledWith({ type: "statementPayment", cardId: "c1", month: "2026-12", item });
  });

  it("excluir um pagamento pede confirmação e depois remove", () => {
    const f = open({ payments: [pay("a", 400, "2026-12-10")] });
    fireEvent.click(screen.getByRole("button", { name: "Excluir pagamento de 10/12/2026" }));
    expect(f.removeItem).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Excluir"));
    expect(f.removeItem).toHaveBeenCalledWith("statementPayments", "a");
  });

  it("pagamentos que fecham o total: fatura quitada, sem botões de pagar", () => {
    open({ payments: [pay("a", 400, "2026-12-10"), pay("b", 600, "2026-12-20")] });
    expect(screen.getByText("✅ Fatura quitada")).toBeTruthy();
    expect(screen.queryByText("Pagar o resto")).toBeNull();
    expect(screen.queryByText("Pagar parte")).toBeNull();
  });

  it("pagamentos acima do total: mostra 'Pago a mais' e sem botões de pagar", () => {
    open({ payments: [pay("a", 400, "2026-12-10"), pay("b", 700, "2026-12-20")] });
    expect(screen.getByText(/Pago a mais .*100,00/)).toBeTruthy();
    expect(screen.queryByText("Pagar o resto")).toBeNull();
  });

  it("fatura marcada como paga: mostra 'Fatura Paga' e nenhum botão de pagar parte", () => {
    const f = open({ paid: true, payments: [pay("a", 400, "2026-12-10")] });
    expect(screen.getByText("✅ Fatura Paga")).toBeTruthy();
    expect(screen.queryByText("Pagar parte")).toBeNull();
    expect(screen.queryByText(/Falta/)).toBeNull();
    fireEvent.click(screen.getByText("✅ Fatura Paga"));
    expect(f.togglePaidStatement).toHaveBeenCalledWith("c1", "2026-12");
  });
});
