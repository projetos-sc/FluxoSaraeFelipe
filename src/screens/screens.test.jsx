import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData, emptyData } from "../test/fixtures";
import Dashboard from "./Dashboard";
import TransactionsTab from "./TransactionsTab";
import CardsTab from "./CardsTab";
import InvestmentsTab from "./InvestmentsTab";
import { withCardStatements } from "../lib/cards";

const month = "2026-12";
const nameOf = (data) => (key) => data.profiles.find((p) => p.key === key)?.name || key;
const fns = () => ({ setTab: vi.fn(), setModal: vi.fn(), setData: vi.fn(), showToast: vi.fn(), removeItem: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), togglePaidStatement: vi.fn() });

function dashboard(data, extra = {}) {
  const f = fns();
  render(<Dashboard data={data} month={month} profileFilter="all" profileName={nameOf(data)} {...f} {...extra} />);
  return f;
}

describe("telas com dados de exemplo", () => {
  it("Dashboard mostra o saldo acumulado", () => {
    dashboard(sampleData());
    expect(screen.getByText(/Saldo Real Acumulado/)).toBeTruthy();
  });
  it("TransactionsTab lista o lançamento", () => {
    const data = sampleData();
    render(<TransactionsTab data={data} month={month} profileFilter="all" profileName={nameOf(data)} {...fns()} />);
    expect(screen.getByRole("heading", { name: "Lançamentos" })).toBeTruthy();
    expect(screen.getAllByText("Salário").length).toBeGreaterThan(0);
  });
  it("CardsTab mostra o cartão", () => {
    const data = sampleData();
    render(<CardsTab data={data} month={month} profileFilter="all" profileName={nameOf(data)} paidStatements={{}} {...fns()} />);
    expect(screen.getByText("Nubank Felipe")).toBeTruthy();
  });
  it("InvestmentsTab mostra o ativo", () => {
    const data = sampleData();
    render(<InvestmentsTab data={data} profileFilter="all" profileName={nameOf(data)} {...fns()} />);
    expect(screen.getByText("Tesouro Selic")).toBeTruthy();
  });
});

describe("telas com dados vazios", () => {
  it("Dashboard renderiza", () => {
    dashboard(emptyData());
    expect(screen.getByText(/Saldo Real Acumulado/)).toBeTruthy();
  });
  it("TransactionsTab mostra o estado vazio", () => {
    const data = emptyData();
    render(<TransactionsTab data={data} month={month} profileFilter="all" profileName={nameOf(data)} {...fns()} />);
    expect(screen.getByText("Nenhum lançamento")).toBeTruthy();
  });
  it("CardsTab mostra o estado vazio", () => {
    const data = emptyData();
    render(<CardsTab data={data} month={month} profileFilter="all" profileName={nameOf(data)} paidStatements={{}} {...fns()} />);
    expect(screen.getByText("Nenhum cartão")).toBeTruthy();
  });
  it("InvestmentsTab renderiza", () => {
    const data = emptyData();
    render(<InvestmentsTab data={data} profileFilter="all" profileName={nameOf(data)} {...fns()} />);
    expect(screen.getByRole("heading", { name: "Investimentos" })).toBeTruthy();
  });
});

describe("Dashboard: card de investimentos", () => {
  it("clicar abre a aba de investimentos", () => {
    const f = dashboard(sampleData());
    fireEvent.click(screen.getByTitle("Abrir Investimentos do Casal"));
    expect(f.setTab).toHaveBeenCalledWith("investments");
  });
});

describe("fatura derivada: Lançamentos e Cartões", () => {
  it("clicar no status da fatura chama togglePaidStatement e não updateItem", () => {
    const data = withCardStatements(sampleData());
    const f = fns();
    render(<TransactionsTab data={data} month={month} profileFilter="all" profileName={nameOf(data)} {...f} />);
    fireEvent.click(screen.getByTitle("Marcar como paga"));
    expect(f.togglePaidStatement).toHaveBeenCalledWith("c1", "2026-12");
    expect(f.updateItem).not.toHaveBeenCalled();
  });
  it("a linha de fatura não tem botão de excluir", () => {
    const data = withCardStatements(sampleData());
    render(<TransactionsTab data={data} month={month} profileFilter="all" profileName={nameOf(data)} {...fns()} />);
    expect(screen.getAllByTitle("Excluir lançamento")).toHaveLength(1);
  });
  it("clicar na linha de fatura não abre o modal de edição", () => {
    const data = withCardStatements(sampleData());
    const f = fns();
    render(<TransactionsTab data={data} month={month} profileFilter="all" profileName={nameOf(data)} {...f} />);
    fireEvent.click(screen.getByText(/Cartão de Crédito/));
    expect(f.setModal).not.toHaveBeenCalled();
  });
  it("a mesma fatura paga aparece paga em Cartões e em Lançamentos", () => {
    const raw = sampleData(); raw.paidStatements = { "c1-2026-12": true };
    const data = withCardStatements(raw);
    const f = fns();
    const { unmount } = render(<CardsTab data={data} month={month} profileFilter="all" profileName={nameOf(data)} paidStatements={data.paidStatements} {...f} />);
    expect(screen.getByText(/Fatura Paga/)).toBeTruthy();
    unmount();
    render(<TransactionsTab data={data} month={month} profileFilter="all" profileName={nameOf(data)} {...f} />);
    // Salário (recebido) e a fatura (paga) podem voltar a pendente; nada fica "para pagar".
    expect(screen.getAllByTitle("Marcar como pendente")).toHaveLength(2);
    expect(screen.queryByTitle("Marcar como paga")).toBeNull();
  });
});

describe("CardsTab: exclusão e ciclo do cartão", () => {
  const renderCards = (data, f) => render(<CardsTab data={data} month={month} profileFilter="all" profileName={nameOf(data)} paidStatements={{}} {...f} />);
  it("excluir compra confirma, remove e avisa", () => {
    const f = fns();
    renderCards(sampleData(), f);
    fireEvent.click(screen.getByRole("button", { name: "Excluir compra Geladeira" }));
    fireEvent.click(screen.getByText("Excluir"));
    expect(f.removeItem).toHaveBeenCalledWith("cardPurchases", "cp1");
    expect(f.showToast).toHaveBeenCalledWith("Excluída");
  });
  it("mostra o ciclo do cartão", () => {
    renderCards(sampleData(), fns());
    expect(screen.getByText(/Fecha dia 5 · vence dia 10/)).toBeTruthy();
  });
  it("avisa quando o fechamento é o padrão (dia 1)", () => {
    const data = sampleData(); data.cards[0].closingDay = 1;
    renderCards(data, fns());
    expect(screen.getByText(/Fecha dia 1 — confira o dia de fechamento/)).toBeTruthy();
  });
});
