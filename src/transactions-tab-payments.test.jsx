import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { sampleData } from "./test/fixtures";
import { withCardStatements } from "./lib/cards";
import TransactionsTab from "./screens/TransactionsTab";

const month = "2026-12";
const nameOf = (data) => (key) => data.profiles.find((p) => p.key === key)?.name || key;
const build = (payments = []) => withCardStatements({
  ...sampleData(),
  cardPurchases: [{ id: "cp1", cardId: "c1", profileKey: "p1", description: "Geladeira", category: "Compras", totalAmount: 1000, installments: 1, purchaseDate: "2026-12-01" }],
  statementPayments: payments,
});
function show(data) {
  const f = { setModal: vi.fn(), removeItem: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), showToast: vi.fn(), togglePaidStatement: vi.fn() };
  render(<TransactionsTab data={data} month={month} profileFilter="all" profileName={nameOf(data)} {...f} />);
  return f;
}
const rowOf = (text) => screen.getByText(text).closest("div[class*='px-4']");
const payment = { id: "sp1", cardId: "c1", month, date: "2026-12-05", amount: 400 };

describe("TransactionsTab: fatura com pagamentos", () => {
  it("o selo da linha de pagamento não alterna nada e explica onde editar", () => {
    const f = show(build([payment]));
    const badge = within(rowOf("Pagamento de fatura • Nubank Felipe")).getByTitle("Pagamento de fatura; edite em Cartões");
    expect(badge.textContent).toBe("Paga");
    fireEvent.click(badge);
    expect(f.togglePaidStatement).not.toHaveBeenCalled();
    expect(f.updateItem).not.toHaveBeenCalled();
    expect(f.setModal).not.toHaveBeenCalled();
  });

  it("o selo da linha pendente com pagamentos abre o modal de pagar o resto", () => {
    const f = show(build([payment]));
    const badge = within(rowOf("Cartão de Crédito • Nubank Felipe")).getByTitle("Pagar o resto da fatura");
    fireEvent.click(badge);
    expect(f.setModal).toHaveBeenCalledWith({ type: "statementPayment", cardId: "c1", month });
    expect(f.togglePaidStatement).not.toHaveBeenCalled();
  });

  it("fatura sem pagamentos mantém o comportamento atual", () => {
    const f = show(build());
    const row = rowOf("Cartão de Crédito • Nubank Felipe");
    fireEvent.click(within(row).getByTitle(/^Marcar como/));
    expect(f.togglePaidStatement).toHaveBeenCalledWith("c1", month);
    expect(f.setModal).not.toHaveBeenCalled();
  });
});
