import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "../test/fixtures";
import Dashboard from "./Dashboard";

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
