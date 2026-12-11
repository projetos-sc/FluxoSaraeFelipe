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

describe("Ajustes: conta", () => {
  it("mostra o e-mail conectado e sai ao clicar", () => {
    const f = open({ user: { email: "teste@exemplo.test" } });
    expect(screen.getByText("Conta")).toBeTruthy();
    expect(screen.getByText("Conectado como teste@exemplo.test")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sair" }));
    expect(f.onSignOut).toHaveBeenCalledTimes(1);
  });

  it("não tem mais nada de PIN", () => {
    open({ user: { email: "teste@exemplo.test" } });
    expect(screen.queryByText(/PIN de Segurança/)).toBeNull();
    expect(screen.queryByText(/Redefinir PIN/)).toBeNull();
    expect(screen.queryByText(/Remover PIN/)).toBeNull();
  });
});
