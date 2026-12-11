import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { sampleData } from "./test/fixtures";
import SettingsTab from "./SettingsCenter";
import { migrateData } from "./dataConfig";

const m = vi.hoisted(() => ({ runMigration: vi.fn(), rollbackToLegacy: vi.fn(), readLegacyData: vi.fn(async () => null) }));
vi.mock("./lib/store/migrate", async (orig) => ({ ...(await orig()), runMigration: m.runMigration, readLegacyData: m.readLegacyData }));
vi.mock("./lib/store/rollback", () => ({ rollbackToLegacy: m.rollbackToLegacy }));

function open(data = sampleData(), storeMode = "legacy") {
  const f = { setData: vi.fn(), showToast: vi.fn(), setModal: vi.fn() };
  render(<SettingsTab data={data} skipNextSave={{ current: false }} db={{ id: "d" }} appId="x" contextTab="dashboard" profileFilter="p1" migrateData={migrateData} storeMode={storeMode} {...f} />);
  return f;
}

beforeEach(() => {
  m.runMigration.mockReset(); m.rollbackToLegacy.mockReset();
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

describe("Ajustes: migrar de verdade", () => {
  it("fica oculto antes da simulação e some quando a simulação tem erros", () => {
    const x = sampleData();
    delete x.cards[0].id;
    open(x);
    fireEvent.click(screen.getByText("Simular migração"));
    expect(screen.queryByText("Migrar agora")).toBeNull();
  });

  it("depois de uma simulação sem erros aparece; cancelar a confirmação não grava nada", () => {
    open();
    fireEvent.click(screen.getByText("Simular migração"));
    window.confirm.mockReturnValue(false);
    fireEvent.click(screen.getByText("Migrar agora"));
    expect(m.runMigration).not.toHaveBeenCalled();
  });

  it("a confirmação avisa dos dois aparelhos e do backup", () => {
    open();
    fireEvent.click(screen.getByText("Simular migração"));
    fireEvent.click(screen.getByText("Migrar agora"));
    const msg = window.confirm.mock.calls[0][0];
    expect(msg).toMatch(/dois aparelhos/);
    expect(msg).toMatch(/backup/i);
  });

  it("confirmado: chama a migração com os dados da tela e mostra o resultado", async () => {
    m.runMigration.mockResolvedValue({ ok: true, counts: { transactions: 1 }, docCount: 14 });
    const data = sampleData();
    open(data);
    fireEvent.click(screen.getByText("Simular migração"));
    fireEvent.click(screen.getByText("Migrar agora"));
    await waitFor(() => expect(m.runMigration).toHaveBeenCalledTimes(1));
    expect(m.runMigration.mock.calls[0][0]).toMatchObject({ db: { id: "d" }, appId: "x", currentData: data });
    expect(await screen.findByText(/Migração concluída/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Recarregar agora" })).toBeTruthy();
  });

  it("falha na migração: mostra o motivo e não oferece recarregar", async () => {
    m.runMigration.mockRejectedValue(new Error("A conferência depois de gravar falhou: x"));
    open();
    fireEvent.click(screen.getByText("Simular migração"));
    fireEvent.click(screen.getByText("Migrar agora"));
    expect(await screen.findByText(/A conferência depois de gravar falhou/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Recarregar agora" })).toBeNull();
  });
});

describe("Ajustes: formato novo ativo", () => {
  it("mostra 'Formato novo ativo' e não mostra simular nem migrar", () => {
    open(sampleData(), "cloud");
    expect(screen.getByText("Formato novo ativo")).toBeTruthy();
    expect(screen.queryByText("Simular migração")).toBeNull();
    expect(screen.queryByText("Migrar agora")).toBeNull();
  });

  it("voltar ao formato antigo: cancelar não grava nada", () => {
    open(sampleData(), "cloud");
    window.confirm.mockReturnValue(false);
    fireEvent.click(screen.getByText("Voltar ao formato antigo"));
    expect(m.rollbackToLegacy).not.toHaveBeenCalled();
  });

  it("voltar ao formato antigo: confirmado chama a volta e oferece recarregar", async () => {
    m.rollbackToLegacy.mockResolvedValue(undefined);
    const data = sampleData();
    open(data, "cloud");
    fireEvent.click(screen.getByText("Voltar ao formato antigo"));
    await waitFor(() => expect(m.rollbackToLegacy).toHaveBeenCalledTimes(1));
    expect(m.rollbackToLegacy.mock.calls[0][0]).toMatchObject({ db: { id: "d" }, appId: "x", currentData: data });
    expect(await screen.findByRole("button", { name: "Recarregar agora" })).toBeTruthy();
  });

  it("falha ao voltar: mostra o motivo", async () => {
    m.rollbackToLegacy.mockRejectedValue(new Error("negado"));
    open(sampleData(), "cloud");
    fireEvent.click(screen.getByText("Voltar ao formato antigo"));
    expect(await screen.findByText(/negado/)).toBeTruthy();
  });
});

describe("Ajustes: recarregar sozinho depois de migrar ou voltar", () => {
  let reload;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    reload = vi.fn();
    Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, reload } });
  });
  afterEach(() => vi.useRealTimers());

  it("migração concluída recarrega a página sozinha em poucos segundos", async () => {
    m.runMigration.mockResolvedValue({ ok: true, docCount: 14 });
    open();
    fireEvent.click(screen.getByText("Simular migração"));
    await act(async () => { fireEvent.click(screen.getByText("Migrar agora")); });
    expect(reload).not.toHaveBeenCalled();
    await act(async () => { vi.advanceTimersByTime(4000); });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("falha na migração não recarrega", async () => {
    m.runMigration.mockRejectedValue(new Error("falhou"));
    open();
    fireEvent.click(screen.getByText("Simular migração"));
    await act(async () => { fireEvent.click(screen.getByText("Migrar agora")); });
    await act(async () => { vi.advanceTimersByTime(10000); });
    expect(reload).not.toHaveBeenCalled();
  });

  it("voltar ao formato antigo concluído também recarrega sozinho", async () => {
    m.rollbackToLegacy.mockResolvedValue(undefined);
    open(sampleData(), "cloud");
    await act(async () => { fireEvent.click(screen.getByText("Voltar ao formato antigo")); });
    await act(async () => { vi.advanceTimersByTime(4000); });
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
