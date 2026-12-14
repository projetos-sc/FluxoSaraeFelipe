import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "./test/fixtures";
import { withCardStatements } from "./lib/cards";
import TransactionsTab from "./screens/TransactionsTab";

const nameOf = (data) => (key) => data.profiles.find((p) => p.key === key)?.name || key;

function open(payments) {
  const raw = sampleData();
  raw.cardPurchases[0] = { ...raw.cardPurchases[0], totalAmount: 1000, installments: 1 };
  raw.statementPayments = payments;
  const data = withCardStatements(raw);
  const f = { setModal: vi.fn(), removeItem: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), showToast: vi.fn(), togglePaidStatement: vi.fn() };
  render(<TransactionsTab data={data} month="2026-12" profileFilter="all" profileName={nameOf(data)} {...f} />);
  return f;
}
const rowOf = (text) => screen.getByText(text).closest("div[class*='hover:bg-black/5']");
const badge = (row) => row.querySelector("button[title^='Marcar como'], button[title='Pagar o resto']");
const pay = { id: "a", cardId: "c1", month: "2026-12", date: "2026-12-10", amount: 400 };

describe("Lançamentos: faturas com pagamentos", () => {
  it("o selo do pagamento não alterna nada", () => {
    const f = open([pay]);
    const row = rowOf("Pagamento de fatura • Nubank Felipe");
    expect(badge(row)).toBeNull();
    fireEvent.click(row.querySelector("[title='Pagamento de fatura; edite em Cartões']"));
    expect(f.togglePaidStatement).not.toHaveBeenCalled();
    expect(f.updateItem).not.toHaveBeenCalled();
    expect(f.setModal).not.toHaveBeenCalled();
  });

  it("o selo do resto abre o modal de pagamento", () => {
    const f = open([pay]);
    fireEvent.click(badge(rowOf("Cartão de Crédito • Nubank Felipe")));
    expect(f.setModal).toHaveBeenCalledWith({ type: "statementPayment", cardId: "c1", month: "2026-12" });
    expect(f.togglePaidStatement).not.toHaveBeenCalled();
  });

  it("fatura sem pagamentos continua alternando paga/pendente", () => {
    const f = open([]);
    fireEvent.click(badge(rowOf("Cartão de Crédito • Nubank Felipe")));
    expect(f.togglePaidStatement).toHaveBeenCalledWith("c1", "2026-12");
    expect(f.setModal).not.toHaveBeenCalled();
  });
});
