import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "./test/fixtures";
import SettingsTab from "./SettingsCenter";
import { migrateData } from "./dataConfig";

vi.mock("firebase/firestore", async (orig) => {
  const real = await orig();
  return { ...real, setDoc: vi.fn(), writeBatch: vi.fn(), getDoc: vi.fn(async () => ({ exists: () => false })) };
});
import * as firestore from "firebase/firestore";

function open(data) {
  const f = { setData: vi.fn(), showToast: vi.fn(), setModal: vi.fn() };
  render(<SettingsTab data={data} skipNextSave={{ current: false }} db={null} appId="x" contextTab="dashboard" profileFilter="p1" migrateData={migrateData} {...f} />);
  return f;
}

describe("Ajustes: simular migração", () => {
  it("dados de exemplo: mostra 'Tudo conferido' e as contagens, sem gravar nada", () => {
    const f = open(sampleData());
    expect(screen.queryByText("Tudo conferido")).toBeNull();
    fireEvent.click(screen.getByText("Simular migração"));
    expect(screen.getByText("Tudo conferido")).toBeTruthy();
    expect(screen.getByTestId("sim-transactions").textContent).toMatch(/1/);
    expect(screen.getByTestId("sim-docs").textContent).toMatch(/\d+/);
    expect(screen.getByText(/a ordem de exibição de cartões, metas e investimentos pode mudar/)).toBeTruthy();
    expect(f.setData).not.toHaveBeenCalled();
    expect(firestore.setDoc).not.toHaveBeenCalled();
    expect(firestore.writeBatch).not.toHaveBeenCalled();
  });

  it("item sem id: mostra o erro e não mostra 'Tudo conferido'", () => {
    const x = sampleData();
    delete x.cards[0].id;
    open(x);
    fireEvent.click(screen.getByText("Simular migração"));
    expect(screen.queryByText("Tudo conferido")).toBeNull();
    expect(screen.getByText(/Encontramos problemas/)).toBeTruthy();
    expect(screen.getByText(/cards: item sem identificador/)).toBeTruthy();
  });

  it("não existe botão de migrar de verdade nesta etapa", () => {
    open(sampleData());
    expect(screen.queryByText(/Migrar agora/)).toBeNull();
  });

  it("usa as cores do tema (superfície, borda e texto), para funcionar no tema escuro", () => {
    open(sampleData());
    const card = screen.getByText("Novo formato de armazenamento").parentElement;
    const style = card.getAttribute("style") || "";
    expect(style).toContain("--c-surface");
    expect(style).toContain("--c-border");
    expect(style).toContain("--c-ink");
    expect(style).not.toContain("--c-card");
  });
});
