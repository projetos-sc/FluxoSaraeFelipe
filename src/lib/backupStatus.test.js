import { describe, it, expect } from "vitest";
import { daysBetween, describeAge, dailyBackupStatus, exportStatus } from "./backupStatus";

const TODAY = "2026-12-17";

describe("daysBetween", () => {
  it("conta dias de calendário, inclusive na virada de mês e de ano", () => {
    expect(daysBetween("2026-12-17", TODAY)).toBe(0);
    expect(daysBetween("2026-12-16", TODAY)).toBe(1);
    expect(daysBetween("2026-11-30", "2026-12-01")).toBe(1);
    expect(daysBetween("2025-12-31", "2026-01-01")).toBe(1);
    expect(daysBetween("2026-12-10", TODAY)).toBe(7);
  });
});

describe("describeAge", () => {
  it("hoje, ontem e há N dias, sempre com a data", () => {
    expect(describeAge("2026-12-17", TODAY)).toBe("hoje (17/12)");
    expect(describeAge("2026-12-16", TODAY)).toBe("ontem (16/12)");
    expect(describeAge("2026-12-12", TODAY)).toBe("há 5 dias (12/12)");
  });
  it("de outro ano mostra o ano; data no futuro (relógio adiantado) vale como hoje", () => {
    expect(describeAge("2025-12-30", "2026-01-02")).toBe("há 3 dias (30/12/2025)");
    expect(describeAge("2026-12-18", TODAY)).toBe("hoje (18/12)");
  });
});

describe("dailyBackupStatus", () => {
  it("até 2 dias sem cópia ainda está ok", () => {
    expect(dailyBackupStatus("2026-12-17", TODAY)).toEqual({ level: "ok", text: "Última cópia diária: hoje (17/12)" });
    expect(dailyBackupStatus("2026-12-15", TODAY).level).toBe("ok");
  });
  it("mais de 2 dias vira alerta, e o texto diz há quantos dias", () => {
    expect(dailyBackupStatus("2026-12-14", TODAY)).toEqual({ level: "warn", text: "Última cópia diária: há 3 dias (14/12)" });
  });
  it("sem nenhuma cópia é alerta", () => {
    expect(dailyBackupStatus(null, TODAY)).toEqual({ level: "warn", text: "Nenhuma cópia diária ainda." });
  });
});

describe("exportStatus", () => {
  const at = (iso) => new Date(iso).getTime();
  it("exportado há menos de 7 dias está ok", () => {
    const now = new Date("2026-12-17T15:00:00Z");
    expect(exportStatus(at("2026-12-17T14:00:00Z"), now)).toEqual({ level: "ok", text: "Último backup exportado: hoje (17/12)" });
    expect(exportStatus(at("2026-12-11T15:00:00Z"), now).level).toBe("ok");
  });
  it("7 dias ou mais é alerta (mesmo limite do lembrete)", () => {
    const now = new Date("2026-12-17T15:00:00Z");
    expect(exportStatus(at("2026-12-10T15:00:00Z"), now)).toEqual({ level: "warn", text: "Último backup exportado: há 7 dias (10/12)" });
  });
  it("nunca exportado neste aparelho é alerta", () => {
    expect(exportStatus(null, new Date("2026-12-17T15:00:00Z"))).toEqual({ level: "warn", text: "Nenhum backup exportado neste aparelho ainda." });
  });
  it("a data usa o dia de Brasília, não o de UTC (22h em Brasília já é o dia seguinte em UTC)", () => {
    const now = new Date("2026-12-18T01:30:00Z"); // 17/12 22:30 em Brasília
    expect(exportStatus(at("2026-12-18T01:00:00Z"), now).text).toBe("Último backup exportado: hoje (17/12)");
  });
});
