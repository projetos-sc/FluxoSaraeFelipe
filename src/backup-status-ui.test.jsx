import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ store: new Map(), listFails: false }));

vi.mock("firebase/firestore", () => ({
  doc: (_db, ...segs) => ({ path: segs.join("/") }),
  collection: (_db, ...segs) => ({ path: segs.join("/") }),
  getDoc: vi.fn(async (ref) => ({ exists: () => h.store.has(ref.path), data: () => h.store.get(ref.path) })),
  setDoc: vi.fn(async (ref, value) => { h.store.set(ref.path, value); }),
  deleteDoc: vi.fn(async (ref) => { h.store.delete(ref.path); }),
  getDocs: vi.fn(async (col) => {
    if (h.listFails) throw new Error("rede");
    return { docs: [...h.store.entries()].filter(([k]) => k.startsWith(col.path + "/")).map(([k, v]) => ({ id: k.slice(col.path.length + 1), data: () => v })) };
  }),
}));

import { sampleData } from "./test/fixtures";
import SettingsTab from "./SettingsCenter";
import { migrateData } from "./dataConfig";
import { todayStr } from "./lib/dates";

const BASE = "artifacts/app/public/data/backups";
const daysAgo = (n) => todayStr(new Date(Date.now() - n * 24 * 60 * 60 * 1000));
const seed = (date) => h.store.set(`${BASE}/${date}`, { date, savedAt: `${date}T08:00:00Z`, data: sampleData() });

function open() {
  const f = { setData: vi.fn(), showToast: vi.fn(), setModal: vi.fn(), onSignOut: vi.fn() };
  render(<SettingsTab data={sampleData()} skipNextSave={{ current: true }} db={{}} appId="app" contextTab="dashboard" profileFilter="p1" migrateData={migrateData} storeMode="legacy" {...f} />);
  return f;
}
const daily = () => screen.findByTestId("backup-status-daily");

beforeEach(() => {
  h.store.clear(); h.listFails = false; localStorage.clear();
  URL.createObjectURL = vi.fn(() => "blob:x"); URL.revokeObjectURL = vi.fn();
});

describe("Ajustes: situação dos backups", () => {
  it("cópia diária de hoje: texto com a data e nível ok", async () => {
    seed(daysAgo(0));
    open();
    const row = await waitFor(async () => { const r = await daily(); expect(r.textContent).toMatch(/Última cópia diária: hoje/); return r; });
    expect(row.getAttribute("data-level")).toBe("ok");
  });

  it("cópia de 5 dias atrás: alerta dizendo há quantos dias", async () => {
    seed(daysAgo(5));
    open();
    await waitFor(async () => {
      const r = await daily();
      expect(r.textContent).toMatch(/há 5 dias/);
      expect(r.getAttribute("data-level")).toBe("warn");
    });
  });

  it("sem nenhuma cópia diária: alerta", async () => {
    open();
    await waitFor(async () => {
      const r = await daily();
      expect(r.textContent).toMatch(/Nenhuma cópia diária ainda/);
      expect(r.getAttribute("data-level")).toBe("warn");
    });
  });

  it("falha ao ler as cópias: avisa que não deu para verificar, sem quebrar a tela", async () => {
    h.listFails = true;
    open();
    await waitFor(async () => expect((await daily()).textContent).toMatch(/Não foi possível verificar as cópias diárias/));
    expect(screen.getByRole("button", { name: /Exportar Backup/ })).toBeTruthy();
  });

  it("nunca exportou: alerta; ao exportar passa a mostrar hoje", async () => {
    open();
    const row = await screen.findByTestId("backup-status-export");
    expect(row.textContent).toMatch(/Nenhum backup exportado neste aparelho ainda/);
    expect(row.getAttribute("data-level")).toBe("warn");
    fireEvent.click(screen.getByRole("button", { name: /Exportar Backup/ }));
    await waitFor(() => expect(screen.getByTestId("backup-status-export").textContent).toMatch(/Último backup exportado: hoje/));
    expect(screen.getByTestId("backup-status-export").getAttribute("data-level")).toBe("ok");
  });

  it("lembra que a cópia semanal fora do Firebase não é conferida pelo app", async () => {
    open();
    expect(await screen.findByText(/cópia semanal fora do Firebase/i)).toBeTruthy();
  });
});
