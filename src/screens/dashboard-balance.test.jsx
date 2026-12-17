import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "../test/fixtures";
import Dashboard from "./Dashboard";
import { withCardStatements } from "../lib/cards";

function open(profileFilter) {
  const data = sampleData();
  const f = { setTab: vi.fn(), setModal: vi.fn(), setData: vi.fn(), showToast: vi.fn() };
  render(<Dashboard data={data} month="2026-12" profileFilter={profileFilter} profileName={(k) => data.profiles.find((p) => p.key === k)?.name || k} {...f} />);
  return f;
}
const buttonLabel = () => screen.getByText("Ajustar base inicial");

describe("Saldo inicial no Dashboard", () => {
  it("abre uma janela do app (sem window.prompt) e salva valor em formato brasileiro", () => {
    const prompt = vi.spyOn(window, "prompt");
    const f = open("p1");
    fireEvent.click(buttonLabel());
    expect(prompt).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Saldo inicial acumulado/), { target: { value: "1.234,56" } });
    fireEvent.click(screen.getByText("Confirmar"));
    const updater = f.setData.mock.calls[0][0];
    expect(updater({ initialBalances: {} }).initialBalances.p1).toBe(1234.56);
  });

  it("valor inválido avisa e não grava", () => {
    const f = open("p1");
    fireEvent.click(buttonLabel());
    fireEvent.change(screen.getByLabelText(/Saldo inicial acumulado/), { target: { value: "abc" } });
    fireEvent.click(screen.getByText("Confirmar"));
    expect(f.showToast).toHaveBeenCalledWith("Valor inválido");
    expect(f.setData).not.toHaveBeenCalled();
  });

  it("na visão do casal pede para escolher um perfil", () => {
    const f = open("all");
    fireEvent.click(screen.getByText("Ajustar por perfil"));
    expect(f.showToast).toHaveBeenCalledWith("Selecione um perfil específico para alterar a base inicial.");
  });
});

describe("Dashboard: somas em centavos e painel por conta", () => {
  const tx = (id, direction, amount, bank, status) => ({ id, profileKey: "p1", date: "2026-12-05", description: id, category: "Outros", direction, amount, status, bank });
  const render1 = (transactions) => {
    const data = sampleData(); data.transactions = transactions;
    return render(<Dashboard data={data} month="2026-12" profileFilter="p1" profileName={(k) => data.profiles.find((p) => p.key === k)?.name || k} setTab={vi.fn()} setModal={vi.fn()} setData={vi.fn()} showToast={vi.fn()} />);
  };
  const base = () => [tx("a", "in", 5, "Itaú", "received")];

  it("conta que zera de verdade (0,3 − 0,1 − 0,2) não aparece no painel", () => {
    render1([...base(), tx("b", "in", 0.3, "Nubank", "received"), tx("c", "out", 0.1, "Nubank", "paid"), tx("d", "out", 0.2, "Nubank", "paid")]);
    expect(screen.queryByText("Nubank")).toBeNull();
    expect(screen.getByText("Itaú")).toBeTruthy();
  });
  it("saldo que zera não mostra sinal negativo", () => {
    const { container } = render1([tx("b", "in", 0.3, "Nubank", "received"), tx("c", "out", 0.1, "Nubank", "paid"), tx("d", "out", 0.2, "Nubank", "paid")]);
    expect(container.textContent).not.toMatch(/-\s?R\$\s?0,00/);
  });
  it("o painel se chama Movimento do mês por conta", () => {
    render1(base());
    expect(screen.getByText("Movimento do mês por conta")).toBeTruthy();
    expect(screen.queryByText("Bancos e Contas")).toBeNull();
  });
});

describe("Dashboard: faturas geradas não abrem o formulário de edição", () => {
  it("clicar numa fatura em Últimos Lançamentos não abre o modal; um lançamento comum abre", () => {
    const raw = sampleData();
    const data = withCardStatements(raw);
    const setModal = vi.fn();
    render(<Dashboard data={data} month="2026-12" profileFilter="all" profileName={(k) => data.profiles.find((p) => p.key === k)?.name || k} setTab={vi.fn()} setModal={setModal} setData={vi.fn()} showToast={vi.fn()} />);
    fireEvent.click(screen.getByText(/Cartão de Crédito/));
    expect(setModal).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Salário"));
    expect(setModal).toHaveBeenCalledWith({ type: "transaction", item: expect.objectContaining({ id: "t1" }) });
  });
});

describe("Visão Geral: despesas por pessoa", () => {
  const withExpenses = () => {
    const data = sampleData();
    data.transactions.push(
      { id: "e1", profileKey: "p1", date: "2026-12-06", description: "Mercado", category: "Alimentação", direction: "out", amount: 600, status: "paid", bank: "Carteira" },
      { id: "e2", profileKey: "p2", date: "2026-12-07", description: "Farmácia", category: "Saúde", direction: "out", amount: 400, status: "paid", bank: "Carteira" },
      { id: "e3", profileKey: "p2", date: "2026-12-08", description: "Ainda não paga", category: "Saúde", direction: "out", amount: 900, status: "pending", bank: "Carteira" },
    );
    return data;
  };
  const show = (profileFilter) => {
    const data = withExpenses();
    render(<Dashboard data={data} month="2026-12" profileFilter={profileFilter} profileName={(k) => data.profiles.find((p) => p.key === k)?.name || k} setTab={vi.fn()} setModal={vi.fn()} setData={vi.fn()} showToast={vi.fn()} />);
  };

  it("em Juntos mostra a divisão das despesas pagas do mês, sem contar as pendentes", () => {
    show("all");
    expect(screen.getByText("Despesas por pessoa")).toBeTruthy();
    expect(screen.getByTestId("spend-split-p1").textContent).toMatch(/60%/);
    expect(screen.getByTestId("spend-split-p2").textContent).toMatch(/40%/);
  });

  it("num perfil só (Felipe) o cartão não aparece", () => {
    show("p1");
    expect(screen.queryByText("Despesas por pessoa")).toBeNull();
  });
});
