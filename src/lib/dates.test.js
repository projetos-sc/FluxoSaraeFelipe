import { describe, it, expect } from "vitest";
import { todayStr, currentMonthStr, addMonths } from "./dates";

describe("todayStr (horário de Brasília)", () => {
  it("às 21h30 em Brasília ainda é o dia anterior ao UTC", () => {
    expect(todayStr(new Date("2026-12-11T00:30:00Z"))).toBe("2026-12-10");
  });
  it("às 00h em Brasília já é o dia novo", () => {
    expect(todayStr(new Date("2026-12-11T03:00:00Z"))).toBe("2026-12-11");
  });
});

describe("currentMonthStr (horário de Brasília)", () => {
  it("23h30 do último dia do mês ainda é o mês corrente", () => {
    expect(currentMonthStr(new Date("2027-01-01T02:30:00Z"))).toBe("2026-12");
  });
  it("logo antes da meia-noite de Brasília do dia 1 ainda é o mês anterior", () => {
    expect(currentMonthStr(new Date("2026-12-01T02:59:59Z"))).toBe("2026-11");
  });
});

describe("addMonths", () => {
  it("avança o ano", () => expect(addMonths("2026-12", 1)).toBe("2027-01"));
  it("volta o ano", () => expect(addMonths("2026-01", -1)).toBe("2025-12"));
  it("mês vazio vira o mês corrente", () => expect(addMonths("", 0)).toBe(currentMonthStr()));
});
