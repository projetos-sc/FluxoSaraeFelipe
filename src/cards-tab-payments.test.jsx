import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "./test/fixtures";
import CardsTab from "./screens/CardsTab";

const month = "2026-12";
const nameOf = (data) => (key) => data.profiles.find((p) => p.key === key)?.name || key;
const pay = (id, amount, date = "2026-12-05") => ({ id, cardId: "c1", month, date, amount });
const build = (payments = [], paidStatements = {}) => ({
  ...sampleData(),
  cardPurchases: [{ id: "cp1", cardId: "c1", profileKey: "p1", description: "Geladeira", category: "Compras", totalAmount: 1000, installments: 1, purchaseDate: "2026-12-01" }],
  statementPayments: payments,
  paidStatements,
});
function show(data) {
  const f = { setModal: vi.fn(), setData: vi.fn(), showToast: vi.fn(), removeItem: vi.fn(), togglePaidStatement: vi.fn() };
  render(<CardsTab data={data} month={month} profileFilter="all" profileName={nameOf(data)} paidStatements={data.paidStatements} {...f} />);
  return f;
}
const btn = (name) => screen.queryByRole("button", { name });

describe("CardsTab: pagamentos da fatura", () => {
  it("fatura sem pagamentos continua como hoje e oferece pagar", () => {
    show(build());
    expect(btn("Marcar como paga")).toBeTruthy();
    expect(btn("Pagar parte")).toBeTruthy();
    expect(screen.queryByTestId("statement-progress-c1")).toBeNull();
  });

  it("com pagamento de 400 em 1000 mostra Pago e Falta, a lista e os dois botões", () => {
    show(build([pay("sp1", 400)]));
    const line = screen.getByTestId("statement-progress-c1").textContent;
    expect(line).toMatch(/Pago.*400,00/);
    expect(line).toMatch(/Falta.*600,00/);
    expect(screen.getByText(/Pagamento em 05\/12/)).toBeTruthy();
    expect(btn("Pagar parte")).toBeTruthy();
    expect(btn("Pagar o resto")).toBeTruthy();
    expect(btn("Marcar como paga")).toBeNull();
  });

  it("Pagar o resto e Pagar parte abrem o modal de pagamento da fatura", () => {
    const f = show(build([pay("sp1", 400)]));
    fireEvent.click(btn("Pagar o resto"));
    expect(f.setModal).toHaveBeenLastCalledWith({ type: "statementPayment", cardId: "c1", month });
    fireEvent.click(btn("Pagar parte"));
    expect(f.setModal).toHaveBeenLastCalledWith({ type: "statementPayment", cardId: "c1", month, blank: true });
  });

  it("pagamentos acima do total mostram Pago a mais e escondem Pagar o resto", () => {
    show(build([pay("sp1", 600), pay("sp2", 500, "2026-12-08")]));
    const line = screen.getByTestId("statement-progress-c1").textContent;
    expect(line).toMatch(/Pago a mais.*100,00/);
    expect(line).not.toMatch(/Falta/);
    expect(btn("Pagar o resto")).toBeNull();
  });

  it("editar um pagamento abre o modal com o item", () => {
    const item = pay("sp1", 400);
    const f = show(build([item]));
    fireEvent.click(btn("Editar pagamento de 05/12"));
    expect(f.setModal).toHaveBeenCalledWith({ type: "statementPayment", cardId: "c1", month, item });
  });

  it("excluir pede confirmação e só então chama removeItem", () => {
    const f = show(build([pay("sp1", 400)]));
    fireEvent.click(btn("Excluir pagamento de 05/12"));
    expect(f.removeItem).not.toHaveBeenCalled();
    expect(screen.getByText("Excluir pagamento?")).toBeTruthy();
    fireEvent.click(btn("Excluir"));
    expect(f.removeItem).toHaveBeenCalledWith("statementPayments", "sp1");
    expect(f.showToast).toHaveBeenCalled();
  });

  it("fatura já marcada como paga mostra Fatura Paga e nenhum botão de pagar", () => {
    show(build([], { "c1-2026-12": true }));
    expect(btn("✅ Fatura Paga")).toBeTruthy();
    expect(btn("Pagar parte")).toBeNull();
    expect(btn("Pagar o resto")).toBeNull();
  });

  it("sem pagamentos não há barra de progresso", () => {
    show(build());
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("com pagamento, a barra mostra 40% e os botões vêm antes da lista de pagamentos", () => {
    show(build([pay("sp1", 400)]));
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("40");
    const pagar = btn("Pagar parte");
    const lista = screen.getByText("Pagamentos");
    expect(pagar.compareDocumentPosition(lista) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("pagamento acima do total limita a barra em 100%", () => {
    show(build([pay("sp1", 1200)]));
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("100");
  });

  it("botões de ícone (editar/excluir) têm área de toque de 44 px", () => {
    show(build([pay("sp1", 400)]));
    const icones = screen.getAllByRole("button").filter((b) => /^(Editar|Excluir) /.test(b.getAttribute("aria-label") || ""));
    expect(icones.length).toBeGreaterThanOrEqual(4);
    for (const b of icones) expect(b.className).toMatch(/min-h-\[44px\]/);
  });
});
