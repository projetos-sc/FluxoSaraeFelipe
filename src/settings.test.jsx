import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "./test/fixtures";
import SettingsTab from "./SettingsCenter";
import { migrateData } from "./dataConfig";

function open(extra = {}) {
  const f = { setData: vi.fn(), showToast: vi.fn(), setModal: vi.fn(), onSignOut: vi.fn() };
  render(<SettingsTab data={sampleData()} skipNextSave={{ current: false }} db={null} appId="x" contextTab="dashboard" profileFilter="p1" migrateData={migrateData} {...f} {...extra} />);
  return f;
}

describe("Ajustes: saldo inicial", () => {
  beforeEach(() => vi.spyOn(window, "confirm").mockReturnValue(true));

  it("salva valor em formato brasileiro", () => {
    const f = open();
    fireEvent.change(screen.getByLabelText("Saldo inicial de Felipe"), { target: { value: "1.234,56" } });
    fireEvent.click(screen.getByText("Salvar base"));
    const updater = f.setData.mock.calls[0][0];
    expect(updater({ initialBalances: {} }).initialBalances.p1).toBe(1234.56);
  });

  it("valor inválido avisa e não grava", () => {
    const f = open();
    fireEvent.change(screen.getByLabelText("Saldo inicial de Felipe"), { target: { value: "abc" } });
    fireEvent.click(screen.getByText("Salvar base"));
    expect(f.showToast).toHaveBeenCalledWith("Saldo inválido");
    expect(f.setData).not.toHaveBeenCalled();
  });
});

describe("Ajustes: mês de início das faturas automáticas", () => {
  const NAME = "Mês de início das faturas automáticas";
  it("abre com o padrão 2026-11 e explica o efeito", () => {
    open({ contextTab: "cards" });
    expect(screen.getByLabelText(NAME).value).toBe("2026-11");
    expect(screen.getByText(/Antes deste mês, lance as faturas manualmente/)).toBeTruthy();
  });
  it("mudar o mês grava em settings sem perder outras configurações", () => {
    const f = open({ contextTab: "cards" });
    fireEvent.change(screen.getByLabelText(NAME), { target: { value: "2026-09" } });
    const out = f.setData.mock.calls[0][0]({ settings: { outra: 1, cardStatementStartMonth: "2026-11" } });
    expect(out.settings).toEqual({ outra: 1, cardStatementStartMonth: "2026-09" });
  });
  it("valor vazio não grava", () => {
    const f = open({ contextTab: "cards" });
    fireEvent.change(screen.getByLabelText(NAME), { target: { value: "" } });
    expect(f.setData).not.toHaveBeenCalled();
  });
  it("mostra o mês configurado", () => {
    const data = sampleData(); data.settings = { cardStatementStartMonth: "2027-02" };
    render(<SettingsTab data={data} skipNextSave={{ current: false }} db={null} appId="x" contextTab="cards" profileFilter="p1" migrateData={migrateData} setData={vi.fn()} showToast={vi.fn()} setModal={vi.fn()} />);
    expect(screen.getByLabelText(NAME).value).toBe("2027-02");
  });
});

describe("Ajustes: exportar backup", () => {
  it("registra a data da exportação para o lembrete semanal", () => {
    localStorage.clear();
    URL.createObjectURL = vi.fn(() => "blob:teste");
    URL.revokeObjectURL = vi.fn();
    const f = open();
    fireEvent.click(screen.getByText("Exportar Backup"));
    expect(f.showToast).toHaveBeenCalledWith("Backup exportado");
    expect(localStorage.getItem("fluxo-casal-last-export")).not.toBeNull();
  });
});

describe("Ajustes: conta", () => {
  it("mostra o e-mail conectado e o botão Sair chama onSignOut", () => {
    const f = open({ user: { email: "teste@exemplo.test" } });
    expect(screen.getByText("Conta")).toBeTruthy();
    expect(screen.getByText("Conectado como teste@exemplo.test")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sair" }));
    expect(f.onSignOut).toHaveBeenCalledTimes(1);
  });

  it("sem usuário, avisa que não há conta conectada", () => {
    open({ user: null });
    expect(screen.getByText("Sem conta conectada.")).toBeTruthy();
  });
});
