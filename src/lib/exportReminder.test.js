import { describe, it, expect, beforeEach } from "vitest";
import { markExported, shouldRemindExport, markReminded, lastExportedAt, LAST_EXPORT_KEY } from "./exportReminder";

const DAY = 24 * 60 * 60 * 1000;
const t0 = new Date("2026-12-01T12:00:00Z");
const after = (days) => new Date(t0.getTime() + days * DAY);

describe("lembrete de exportar backup", () => {
  beforeEach(() => localStorage.clear());

  it("na primeira vez só começa a contar, sem lembrar", () => {
    expect(shouldRemindExport(t0)).toBe(false);
    expect(localStorage.getItem(LAST_EXPORT_KEY)).not.toBeNull();
  });

  it("lembra depois de 7 dias sem exportar", () => {
    shouldRemindExport(t0);
    expect(shouldRemindExport(after(6))).toBe(false);
    expect(shouldRemindExport(after(7))).toBe(true);
  });

  it("depois de exportar, volta a zero", () => {
    shouldRemindExport(t0);
    markExported(after(10));
    expect(shouldRemindExport(after(12))).toBe(false);
    expect(shouldRemindExport(after(17))).toBe(true);
  });

  it("depois de avisar, só avisa de novo no dia seguinte", () => {
    shouldRemindExport(t0);
    expect(shouldRemindExport(after(8))).toBe(true);
    markReminded(after(8));
    expect(shouldRemindExport(after(8))).toBe(false);
    expect(shouldRemindExport(after(9.1))).toBe(true);
  });
});

describe("último backup realmente exportado", () => {
  beforeEach(() => localStorage.clear());

  it("começa vazio, e a contagem do lembrete (que grava a 1ª abertura) não conta como exportação", () => {
    expect(lastExportedAt()).toBeNull();
    shouldRemindExport(t0);
    expect(localStorage.getItem(LAST_EXPORT_KEY)).not.toBeNull();
    expect(lastExportedAt()).toBeNull();
  });

  it("só markExported grava, com o instante da exportação", () => {
    markExported(after(3));
    expect(lastExportedAt()).toBe(after(3).getTime());
  });
});
