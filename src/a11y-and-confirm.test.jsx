import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "./test/fixtures";
import SettingsTab from "./SettingsCenter";
import InvestmentsTab from "./screens/InvestmentsTab";
import CardsTab from "./screens/CardsTab";
import ModalRouter from "./forms/ModalRouter";
import MonthNav from "./components/MonthNav";
import { migrateData } from "./dataConfig";

const nameOf = (data) => (key) => data.profiles.find((p) => p.key === key)?.name || key;
const fns = () => ({ setModal: vi.fn(), setData: vi.fn(), showToast: vi.fn(), removeItem: vi.fn(), updateItem: vi.fn(), togglePaidStatement: vi.fn() });

describe("Ajustes: nome do perfil", () => {
  function open() {
    const f = { setData: vi.fn(), showToast: vi.fn(), setModal: vi.fn(), setSavedPin: vi.fn() };
    render(<SettingsTab data={sampleData()} skipNextSave={{ current: false }} savedPin="" db={null} appId="x" contextTab="dashboard" profileFilter="p1" migrateData={migrateData} {...f} />);
    return f;
  }
  it("só grava ao sair do campo", () => {
    const f = open();
    const input = screen.getByDisplayValue("Felipe");
    fireEvent.change(input, { target: { value: "Felipe Souza" } });
    expect(f.setData).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(f.setData).toHaveBeenCalledTimes(1);
    const updated = f.setData.mock.calls[0][0]({ profiles: [{ key: "p1", name: "Felipe" }] });
    expect(updated.profiles[0].name).toBe("Felipe Souza");
  });
  it("nome apagado volta ao antigo e não grava", () => {
    const f = open();
    const input = screen.getByDisplayValue("Felipe");
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);
    expect(f.setData).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue("Felipe")).toBeTruthy();
  });
});

describe("Ajustes: nome do perfil acompanha mudança vinda de outro aparelho", () => {
  it("focar e sair do campo não desfaz a renomeação do parceiro", () => {
    const f = { setData: vi.fn(), showToast: vi.fn(), setModal: vi.fn(), setSavedPin: vi.fn() };
    const props = { skipNextSave: { current: false }, savedPin: "", db: null, appId: "x", contextTab: "dashboard", profileFilter: "p1", migrateData, ...f };
    const data = sampleData();
    const { rerender } = render(<SettingsTab data={data} {...props} />);
    const renamed = { ...data, profiles: data.profiles.map((p) => (p.key === "p1" ? { ...p, name: "Fe" } : p)) };
    rerender(<SettingsTab data={renamed} {...props} />);
    const input = screen.getByDisplayValue("Fe");
    fireEvent.focus(input);
    fireEvent.blur(input);
    expect(f.setData).not.toHaveBeenCalled();
  });
});

describe("Excluir meta pede confirmação", () => {
  it("cancelar não apaga; confirmar apaga", () => {
    const data = sampleData();
    const f = fns();
    render(<InvestmentsTab data={data} profileFilter="all" profileName={nameOf(data)} {...f} />);
    fireEvent.click(screen.getByRole("button", { name: "Excluir meta Viagem" }));
    expect(f.removeItem).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Cancelar"));
    expect(f.removeItem).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Excluir meta Viagem" }));
    fireEvent.click(screen.getByText("Excluir"));
    expect(f.removeItem).toHaveBeenCalledWith("goals", "g1");
  });
});

describe("botões só com ícone têm nome acessível", () => {
  it("Cartões", () => {
    const data = sampleData();
    render(<CardsTab data={data} month="2026-12" profileFilter="all" profileName={nameOf(data)} paidStatements={{}} {...fns()} />);
    for (const name of ["Editar cartão Nubank Felipe", "Excluir cartão Nubank Felipe", "Excluir compra Geladeira"]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
  });
  it("Investimentos", () => {
    const data = sampleData();
    render(<InvestmentsTab data={data} profileFilter="all" profileName={nameOf(data)} {...fns()} />);
    expect(screen.getByRole("button", { name: "Excluir ativo Tesouro Selic" })).toBeTruthy();
  });
  it("fechar janela", () => {
    render(<ModalRouter modal={{ type: "card" }} data={sampleData()} month="2026-12" profileFilter="all" onClose={vi.fn()} setData={vi.fn()} addItem={vi.fn()} updateItem={vi.fn()} removeItem={vi.fn()} showToast={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Fechar" })).toBeTruthy();
  });
  it("navegação de mês muda o mês", () => {
    const onChange = vi.fn();
    render(<MonthNav month="2026-12" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Mês anterior" }));
    expect(onChange).toHaveBeenLastCalledWith("2026-11");
    fireEvent.click(screen.getByRole("button", { name: "Próximo mês" }));
    expect(onChange).toHaveBeenLastCalledWith("2027-01");
  });
});
