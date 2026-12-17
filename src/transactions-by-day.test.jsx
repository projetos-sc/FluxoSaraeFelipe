import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { sampleData } from "./test/fixtures";
import TransactionsTab from "./screens/TransactionsTab";

const month = "2026-12";
const nameOf = (data) => (key) => data.profiles.find((p) => p.key === key)?.name || key;
const tx = (id, date, direction, amount, description, extra = {}) => ({ id, date, direction, amount, description, category: "Geral", profileKey: "p1", status: direction === "in" ? "received" : "paid", ...extra });
function show(transactions) {
  const data = { ...sampleData(), transactions, cardPurchases: [], statementPayments: [], cards: [] };
  const f = { setModal: vi.fn(), removeItem: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), showToast: vi.fn(), togglePaidStatement: vi.fn() };
  render(<TransactionsTab data={data} month={month} profileFilter="all" profileName={nameOf(data)} {...f} />);
  return f;
}

describe("TransactionsTab: agrupado por dia", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-14T15:00:00Z")); });
  afterEach(() => vi.useRealTimers());

  const base = () => [
    tx("a", "2026-12-10", "out", 30, "Mercado"),
    tx("b", "2026-12-10", "in", 100, "Pix recebido"),
    tx("c", "2026-12-12", "out", 20, "Farmácia"),
    tx("d", "2026-12-14", "out", 5, "Padaria"),
  ];

  it("mostra um cabeçalho por dia, do mais recente ao mais antigo, com Hoje e dia da semana", () => {
    show(base());
    const titulos = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titulos).toEqual(["Hoje, 14/12", "sáb, 12/12", "qui, 10/12"]);
  });

  it("cada cabeçalho traz o saldo do dia (receitas menos despesas)", () => {
    show(base());
    const dia10 = screen.getByRole("heading", { name: "qui, 10/12" }).parentElement;
    expect(within(dia10).getByText(/70,00/)).toBeTruthy();
    const dia12 = screen.getByRole("heading", { name: "sáb, 12/12" }).parentElement;
    expect(within(dia12).getByText(/20,00/)).toBeTruthy();
  });

  it("a linha não repete a data, que já está no cabeçalho", () => {
    show(base());
    expect(screen.getAllByText(/10\/12/)).toHaveLength(1);
  });

  it("a busca esconde os dias sem resultado", () => {
    show(base());
    fireEvent.change(screen.getByPlaceholderText("Buscar..."), { target: { value: "farm" } });
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["sáb, 12/12"]);
  });

  it("clicar na linha continua abrindo o lançamento para editar", () => {
    const f = show(base());
    fireEvent.click(screen.getByText("Farmácia"));
    expect(f.setModal).toHaveBeenCalledWith(expect.objectContaining({ type: "transaction" }));
  });
});
