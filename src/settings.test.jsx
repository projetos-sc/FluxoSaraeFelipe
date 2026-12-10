import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { sampleData } from "./test/fixtures";
import SettingsTab from "./SettingsCenter";
import { migrateData } from "./dataConfig";

function open(extra = {}) {
  const f = { setData: vi.fn(), showToast: vi.fn(), setModal: vi.fn(), setSavedPin: vi.fn() };
  render(<SettingsTab data={sampleData()} skipNextSave={{ current: false }} savedPin="" db={null} appId="x" contextTab="dashboard" profileFilter="p1" migrateData={migrateData} {...f} {...extra} />);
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
