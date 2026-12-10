import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData, emptyData } from "../test/fixtures";
import Dashboard from "./Dashboard";
import TransactionsTab from "./TransactionsTab";
import CardsTab from "./CardsTab";
import InvestmentsTab from "./InvestmentsTab";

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
