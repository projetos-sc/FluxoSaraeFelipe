import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "../test/fixtures";
import ModalRouter from "./ModalRouter";
import PinLockScreen from "../screens/PinLockScreen";
import { fmtMonthLabel } from "../lib/format";

function open(modal) {
  const data = sampleData();
  const fns = { onClose: vi.fn(), setData: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), removeItem: vi.fn(), showToast: vi.fn() };
  render(<ModalRouter modal={modal} data={data} month="2026-12" profileFilter="all" {...fns} />);
  return { data, ...fns };
}

describe("ModalRouter abre cada formulário", () => {
  it.each([
    [{ type: "transaction" }, "Novo Lançamento"],
    [{ type: "card" }, "Novo Cartão"],
    [{ type: "cardPurchase" }, "Compra no Cartão"],
    [{ type: "investment" }, "Novo Investimento"],
    [{ type: "goal" }, "Novo Objetivo"],
  ])("%j mostra %s", (modal, title) => {
    open(modal);
    expect(screen.getByText(title)).toBeTruthy();
  });

  it("ajuste de meta mostra o nome da meta", () => {
    const data = sampleData();
    open({ type: "goalAdjust", item: data.goals[0], direction: "add" });
    expect(screen.getByText("Guardar em Viagem")).toBeTruthy();
  });
});

describe("PinLockScreen", () => {
  it("PIN errado mostra erro e não desbloqueia", () => {
    const onUnlock = vi.fn();
    render(<PinLockScreen onUnlock={onUnlock} savedPin="1234" setSavedPin={vi.fn()} theme="light" toggleTheme={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText("••••"), { target: { value: "0000" } });
    fireEvent.click(screen.getByText("DESBLOQUEAR PAINEL"));
    expect(screen.getByText("PIN incorreto. Tente novamente.")).toBeTruthy();
    expect(onUnlock).not.toHaveBeenCalled();
  });
  it("PIN certo desbloqueia", () => {
    const onUnlock = vi.fn();
    render(<PinLockScreen onUnlock={onUnlock} savedPin="1234" setSavedPin={vi.fn()} theme="light" toggleTheme={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText("••••"), { target: { value: "1234" } });
    fireEvent.click(screen.getByText("DESBLOQUEAR PAINEL"));
    expect(onUnlock).toHaveBeenCalledTimes(1);
  });
});

describe("Compra no cartão: data da compra", () => {
  const setup = (modal, month = "2020-05") => {
    const data = sampleData();
    const fns = { onClose: vi.fn(), setData: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), removeItem: vi.fn(), showToast: vi.fn() };
    render(<ModalRouter modal={modal} data={data} month={month} profileFilter="all" {...fns} />);
    return { data, ...fns };
  };
  const fill = (total) => {
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Notebook" } });
    fireEvent.change(screen.getByLabelText("Valor Total (R$)"), { target: { value: total } });
  };

  it("compra nova em mês passado abre no dia 1 daquele mês", () => {
    setup({ type: "cardPurchase" });
    expect(screen.getByLabelText("Data da compra").value).toBe("2020-05-01");
  });
  it("editar mantém a data original mesmo olhando outro mês", () => {
    const data = sampleData();
    const { updateItem } = setup({ type: "cardPurchase", item: { ...data.cardPurchases[0], purchaseDate: "2026-09-14" } }, "2026-12");
    fireEvent.click(screen.getByText("Lançar na Fatura"));
    expect(updateItem).toHaveBeenCalledWith("cardPurchases", "cp1", expect.objectContaining({ purchaseDate: "2026-09-14" }));
  });
  it("grava a data escolhida e avisa em que fatura caiu (fechamento dia 5)", () => {
    const { addItem, showToast } = setup({ type: "cardPurchase" });
    fill("100");
    fireEvent.change(screen.getByLabelText("Data da compra"), { target: { value: "2026-11-20" } });
    fireEvent.click(screen.getByText("Lançar na Fatura"));
    expect(addItem).toHaveBeenCalledWith("cardPurchases", expect.objectContaining({ purchaseDate: "2026-11-20", totalAmount: 100 }));
    expect(showToast).toHaveBeenCalledWith(`Compra lançada na fatura de ${fmtMonthLabel("2026-12")}`);
  });
  it("sem data válida não grava", () => {
    const { addItem, showToast } = setup({ type: "cardPurchase" });
    fill("100");
    fireEvent.change(screen.getByLabelText("Data da compra"), { target: { value: "" } });
    fireEvent.click(screen.getByText("Lançar na Fatura"));
    expect(addItem).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalled();
  });
});

describe("Valores inválidos são recusados", () => {
  const MSG = "Informe um valor maior que zero";
  const BAD = ["", "0", "-5", "abc"];
  const setup = (modal) => {
    const data = sampleData();
    const fns = { onClose: vi.fn(), setData: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), removeItem: vi.fn(), showToast: vi.fn() };
    render(<ModalRouter modal={modal} data={data} month="2026-12" profileFilter="p1" {...fns} />);
    return { data, ...fns };
  };
  const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

  describe.each(BAD)("valor %j", (bad) => {
    it("Lançamento", () => {
      const f = setup({ type: "transaction" });
      type("Descrição", "Mercado"); type("Valor", bad);
      fireEvent.click(screen.getByText("Salvar"));
      expect(f.addItem).not.toHaveBeenCalled(); expect(f.showToast).toHaveBeenCalledWith(MSG);
    });
    it("Compra no cartão", () => {
      const f = setup({ type: "cardPurchase" });
      type("Descrição", "TV"); type("Valor Total (R$)", bad);
      fireEvent.click(screen.getByText("Lançar na Fatura"));
      expect(f.addItem).not.toHaveBeenCalled(); expect(f.showToast).toHaveBeenCalledWith(MSG);
    });
    it("Meta", () => {
      const f = setup({ type: "goal" });
      type("Nome / Motivo", "Viagem"); type("Valor Alvo (R$)", bad);
      fireEvent.click(screen.getByText("Salvar"));
      expect(f.addItem).not.toHaveBeenCalled(); expect(f.showToast).toHaveBeenCalledWith(MSG);
    });
    it("Investimento (valor investido)", () => {
      const f = setup({ type: "investment" });
      type("Nome do Ativo", "CDB"); type("Valor Investido (R$)", bad);
      fireEvent.click(screen.getByText("Salvar"));
      expect(f.addItem).not.toHaveBeenCalled(); expect(f.showToast).toHaveBeenCalledWith(MSG);
    });
    it("Guardar/retirar da meta", () => {
      const data = sampleData();
      const f = setup({ type: "goalAdjust", item: data.goals[0], direction: "add" });
      type("Valor (R$)", bad);
      fireEvent.click(screen.getByText("Confirmar Movimentação"));
      expect(f.updateItem).not.toHaveBeenCalled(); expect(f.showToast).toHaveBeenCalledWith(MSG);
    });
  });

  it("valor válido grava o número", () => {
    const f = setup({ type: "transaction" });
    type("Descrição", "Mercado"); type("Valor", "12.5");
    fireEvent.click(screen.getByText("Salvar"));
    expect(f.addItem).toHaveBeenCalledWith("transactions", expect.objectContaining({ amount: 12.5 }));
  });
  it("investimento: valor atual negativo é recusado, zero é aceito", () => {
    const f = setup({ type: "investment" });
    type("Nome do Ativo", "CDB"); type("Valor Investido (R$)", "100"); type("Valor Atual (R$)", "-1");
    fireEvent.click(screen.getByText("Salvar"));
    expect(f.addItem).not.toHaveBeenCalled(); expect(f.showToast).toHaveBeenCalledWith(MSG);
    type("Valor Atual (R$)", "0");
    fireEvent.click(screen.getByText("Salvar"));
    expect(f.addItem).toHaveBeenCalledWith("investments", expect.objectContaining({ investedAmount: 100, marketValue: 0 }));
  });
  it("guardar valor positivo soma na meta", () => {
    const data = sampleData();
    const f = setup({ type: "goalAdjust", item: data.goals[0], direction: "add" });
    type("Valor (R$)", "50");
    fireEvent.click(screen.getByText("Confirmar Movimentação"));
    expect(f.updateItem).toHaveBeenCalledWith("goals", "g1", { currentAmount: 1050 });
  });

  describe("parcelas da compra no cartão", () => {
    const buy = (installments) => {
      const f = setup({ type: "cardPurchase" });
      type("Descrição", "TV"); type("Valor Total (R$)", "100"); type("Parcelas", installments);
      fireEvent.click(screen.getByText("Lançar na Fatura"));
      return f;
    };
    it.each([["2.5", 2], ["", 1], ["0", 1], ["12", 12], ["99", 99]])("%j vira %i", (input, expected) => {
      expect(buy(input).addItem).toHaveBeenCalledWith("cardPurchases", expect.objectContaining({ installments: expected }));
    });
    it("mais de 99 é recusado", () => {
      const f = buy("150");
      expect(f.addItem).not.toHaveBeenCalled();
      expect(f.showToast).toHaveBeenCalledWith("Parcelas devem ser de 1 a 99");
    });
  });
});

describe("Editar cartão preserva o arquivamento", () => {
  const edit = (active) => {
    const data = sampleData(); data.cards[0].active = active;
    const fns = { onClose: vi.fn(), setData: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), removeItem: vi.fn(), showToast: vi.fn() };
    render(<ModalRouter modal={{ type: "card", item: data.cards[0] }} data={data} month="2026-12" profileFilter="all" {...fns} />);
    fireEvent.click(screen.getByText("Salvar Cartão"));
    return fns;
  };
  it("cartão arquivado continua arquivado depois de editar", () => {
    expect(edit(false).updateItem).toHaveBeenCalledWith("cards", "c1", expect.objectContaining({ active: false }));
  });
  it("cartão ativo continua ativo", () => {
    expect(edit(true).updateItem).toHaveBeenCalledWith("cards", "c1", expect.objectContaining({ active: true }));
  });
  it("cartão novo nasce ativo", () => {
    const data = sampleData();
    const fns = { onClose: vi.fn(), setData: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), removeItem: vi.fn(), showToast: vi.fn() };
    render(<ModalRouter modal={{ type: "card" }} data={data} month="2026-12" profileFilter="p1" {...fns} />);
    fireEvent.change(screen.getByLabelText("Nome do Cartão"), { target: { value: "Novo" } });
    fireEvent.click(screen.getByText("Salvar Cartão"));
    expect(fns.addItem).toHaveBeenCalledWith("cards", expect.objectContaining({ active: true }));
  });
});
