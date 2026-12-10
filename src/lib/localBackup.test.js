import { describe, it, expect, beforeEach } from "vitest";
import { hasMeaningfulUserData, readLocalBackup, writeLocalBackup } from "./localBackup";

describe("hasMeaningfulUserData", () => {
  it.each([
    [{}, false],
    [null, false],
    [{ transactions: [{}] }, true],
    [{ initialBalances: { p1: 5 } }, true],
    [{ initialBalances: { p1: 0 } }, false],
  ])("%j → %s", (value, expected) => expect(hasMeaningfulUserData(value)).toBe(expected));
});

describe("backup local", () => {
  beforeEach(() => localStorage.clear());
  it("grava e lê de volta", () => {
    writeLocalBackup("k", { transactions: [{ id: "a" }] });
    expect(readLocalBackup("k")).toEqual({ transactions: [{ id: "a" }] });
  });
  it("não grava estado vazio", () => {
    writeLocalBackup("k", { transactions: [] });
    expect(localStorage.getItem("k")).toBeNull();
  });
});
