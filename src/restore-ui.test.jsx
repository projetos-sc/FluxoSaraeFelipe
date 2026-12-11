import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";

const h = vi.hoisted(() => ({ store: new Map(), setDocFails: false }));

vi.mock("firebase/firestore", () => ({
  doc: (_db, ...segs) => ({ path: segs.join("/") }),
  collection: (_db, ...segs) => ({ path: segs.join("/") }),
  getDoc: vi.fn(async (ref) => ({ exists: () => h.store.has(ref.path), data: () => h.store.get(ref.path) })),
  setDoc: vi.fn(async (ref, value) => { if (h.setDocFails) throw new Error("rede"); h.store.set(ref.path, value); }),
  deleteDoc: vi.fn(async (ref) => { h.store.delete(ref.path); }),
  getDocs: vi.fn(async (col) => ({
    docs: [...h.store.entries()].filter(([k]) => k.startsWith(col.path + "/")).map(([k, v]) => ({ id: k.slice(col.path.length + 1), data: () => v })),
  })),
}));

import { sampleData } from "./test/fixtures";
import SettingsTab from "./SettingsCenter";
import { migrateData } from "./dataConfig";

const BASE = "artifacts/app/public/data/backups";
const old = () => ({ ...sampleData(), transactions: [{ ...sampleData().transactions[0], description: "Lançamento da cópia" }] });

function open({ storeMode = "legacy", withReplace = false } = {}) {
  const replaceData = vi.fn();
  const f = { setData: vi.fn(), showToast: vi.fn(), setModal: vi.fn(), onSignOut: vi.fn() };
  render(<SettingsTab data={sampleData()} skipNextSave={{ current: true }} db={{}} appId="app" contextTab="dashboard" profileFilter="p1" migrateData={migrateData} storeMode={storeMode} {...(withReplace ? { replaceData } : {})} user={{ email: "t@exemplo.test" }} {...f} />);
  return Object.assign(f, { replaceData });
}
const safetyKeys = () => [...h.store.keys()].filter((k) => k.includes("/antes-"));

beforeEach(() => {
  h.store.clear(); h.setDocFails = false;
  h.store.set(`${BASE}/2026-12-10`, { date: "2026-12-10", savedAt: "2026-12-10T08:00:00Z", data: old() });
  h.store.set(`${BASE}/2026-12-11`, { date: "2026-12-11", savedAt: "2026-12-11T08:00:00Z", data: old() });
});

describe("Ajustes: restaurar cópia diária", () => {
  it("lista as cópias disponíveis, da mais nova para a mais antiga", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: /Restaurar cópia diária/ }));
    const items = await screen.findAllByRole("button", { name: /^Restaurar 1[01]\/12\/2026/ });
    expect(items.map((b) => b.textContent)).toEqual([expect.stringContaining("11/12/2026"), expect.stringContaining("10/12/2026")]);
  });

  it("pede confirmação: se cancelar, nada muda e nada é gravado", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const f = open();
    fireEvent.click(screen.getByRole("button", { name: /Restaurar cópia diária/ }));
    fireEvent.click(await screen.findByRole("button", { name: /^Restaurar 11\/12\/2026/ }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm.mock.calls[0][0]).toMatch(/substituídos/);
    expect(f.setData).not.toHaveBeenCalled();
    expect(safetyKeys()).toHaveLength(0);
  });

  it("confirmando: guarda o estado atual e depois restaura", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const f = open();
    fireEvent.click(screen.getByRole("button", { name: /Restaurar cópia diária/ }));
    fireEvent.click(await screen.findByRole("button", { name: /^Restaurar 11\/12\/2026/ }));
    await waitFor(() => expect(f.setData).toHaveBeenCalledTimes(1));
    expect(safetyKeys()).toHaveLength(1);
    expect(h.store.get(safetyKeys()[0]).data.transactions[0].description).toBe("Salário");
    const restored = f.setData.mock.calls[0][0];
    expect(restored.transactions[0].description).toBe("Lançamento da cópia");
  });

  it("se a cópia de segurança falhar, não restaura e avisa", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    h.setDocFails = true;
    const f = open();
    fireEvent.click(screen.getByRole("button", { name: /Restaurar cópia diária/ }));
    fireEvent.click(await screen.findByRole("button", { name: /^Restaurar 11\/12\/2026/ }));
    await waitFor(() => expect(f.showToast).toHaveBeenCalledWith(expect.stringMatching(/nada foi alterado/i)));
    expect(f.setData).not.toHaveBeenCalled();
  });
});

describe("Ajustes: restaurar arquivo", () => {
  const pick = (json) => {
    const input = document.querySelector('input[type="file"]');
    const file = new File([json], "backup.json", { type: "application/json" });
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    fireEvent.change(input);
  };

  it("pede confirmação e guarda o estado atual antes de importar", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const f = open();
    pick(JSON.stringify(old()));
    await waitFor(() => expect(f.setData).toHaveBeenCalledTimes(1));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(safetyKeys()).toHaveLength(1);
  });

  it("cancelar a confirmação não altera nada", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const f = open();
    pick(JSON.stringify(old()));
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(f.setData).not.toHaveBeenCalled();
    expect(safetyKeys()).toHaveLength(0);
  });

  it("arquivo inválido avisa e não pede confirmação", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const f = open();
    pick("isto não é json");
    await waitFor(() => expect(f.showToast).toHaveBeenCalledWith("Arquivo inválido"));
    expect(confirm).not.toHaveBeenCalled();
    expect(f.setData).not.toHaveBeenCalled();
  });
});

describe("Ajustes: restaurar no formato novo", () => {
  const pick = (json) => {
    const input = document.querySelector('input[type="file"]');
    const file = new File([json], "backup.json", { type: "application/json" });
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    fireEvent.change(input);
  };

  it("arquivo com item inválido é recusado antes de qualquer gravação", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const f = open({ storeMode: "cloud", withReplace: true });
    const ruim = old();
    ruim.transactions[0] = { ...ruim.transactions[0], date: "" };
    pick(JSON.stringify(ruim));
    await waitFor(() => expect(f.showToast).toHaveBeenCalledWith(expect.stringMatching(/recusado/i)));
    expect(confirm).not.toHaveBeenCalled();
    expect(f.replaceData).not.toHaveBeenCalled();
    expect(f.setData).not.toHaveBeenCalled();
    expect(safetyKeys()).toHaveLength(0);
  });

  it("restauração válida usa replaceData (sem oferecer Desfazer) e não o setData comum", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const f = open({ storeMode: "cloud", withReplace: true });
    pick(JSON.stringify(old()));
    await waitFor(() => expect(f.replaceData).toHaveBeenCalledTimes(1));
    expect(f.setData).not.toHaveBeenCalled();
  });

  it("no formato antigo a validação extra não existe: arquivo com data vazia continua sendo aceito", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const f = open({ storeMode: "legacy" });
    const x = old();
    x.transactions[0] = { ...x.transactions[0], date: "" };
    pick(JSON.stringify(x));
    await waitFor(() => expect(f.setData).toHaveBeenCalledTimes(1));
  });
});

describe("Ajustes: restaurar cópia diária em partes", () => {
  it("lista a cópia em partes, reconstrói e restaura", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const dados = old();
    const text = JSON.stringify(dados);
    const meio = Math.floor(text.length / 2);
    h.store.set(`${BASE}/2026-12-12`, { date: "2026-12-12", savedAt: "2026-12-12T08:00:00Z", counts: { transactions: 1, cards: 0 }, chunked: true, parts: 2 });
    h.store.set(`${BASE}/2026-12-12__p0`, { index: 0, text: text.slice(0, meio) });
    h.store.set(`${BASE}/2026-12-12__p1`, { index: 1, text: text.slice(meio) });
    const f = open();
    fireEvent.click(screen.getByRole("button", { name: /Restaurar cópia diária/ }));
    fireEvent.click(await screen.findByRole("button", { name: /^Restaurar 12\/12\/2026/ }));
    await waitFor(() => expect(f.setData).toHaveBeenCalledTimes(1));
    expect(f.setData.mock.calls[0][0].transactions[0].description).toBe("Lançamento da cópia");
  });

  it("cópia em partes incompleta: avisa e não restaura nada", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    h.store.set(`${BASE}/2026-12-12`, { date: "2026-12-12", savedAt: "x", counts: { transactions: 1, cards: 0 }, chunked: true, parts: 2 });
    h.store.set(`${BASE}/2026-12-12__p0`, { index: 0, text: "{" });
    const f = open();
    fireEvent.click(screen.getByRole("button", { name: /Restaurar cópia diária/ }));
    fireEvent.click(await screen.findByRole("button", { name: /^Restaurar 12\/12\/2026/ }));
    await waitFor(() => expect(f.showToast).toHaveBeenCalledWith(expect.stringMatching(/incompleta/i)));
    expect(f.setData).not.toHaveBeenCalled();
    expect(safetyKeys()).toHaveLength(0);
  });

  it("durante a leitura das partes os botões ficam travados, e erro de rede mostra mensagem em português", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    h.store.set(`${BASE}/2026-12-12`, { date: "2026-12-12", savedAt: "x", counts: { transactions: 1, cards: 0 }, chunked: true, parts: 1 });
    let release;
    const gate = new Promise((r) => { release = r; });
    const { getDoc } = await import("firebase/firestore");
    getDoc.mockImplementationOnce(async () => { await gate; throw new Error("Failed to get document because the client is offline."); });
    const f = open();
    fireEvent.click(screen.getByRole("button", { name: /Restaurar cópia diária/ }));
    fireEvent.click(await screen.findByRole("button", { name: /^Restaurar 12\/12\/2026/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Restaurar Arquivo/ }).disabled).toBe(true));
    release();
    await waitFor(() => expect(f.showToast).toHaveBeenCalledWith("Não foi possível ler a cópia."));
    expect(f.setData).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Restaurar Arquivo/ }).disabled).toBe(false);
  });
});
