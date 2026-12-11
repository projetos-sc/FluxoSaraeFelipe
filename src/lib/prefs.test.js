import { describe, it, expect, beforeEach } from "vitest";
import * as prefs from "./prefs";
import { clearLegacyPin, THEME_KEY } from "./prefs";

describe("clearLegacyPin", () => {
  beforeEach(() => localStorage.clear());

  it("remove o PIN antigo do aparelho", () => {
    localStorage.setItem("fluxo-casal-pin", "1234");
    clearLegacyPin();
    expect(localStorage.getItem("fluxo-casal-pin")).toBeNull();
  });

  it("não mexe na chave do tema", () => {
    localStorage.setItem("fluxo-casal-pin", "1234");
    localStorage.setItem(THEME_KEY, "dark");
    clearLegacyPin();
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  });
});

describe("PIN removido", () => {
  it("prefs não exporta mais funções de PIN", () => {
    expect(prefs.loadPin).toBeUndefined();
    expect(prefs.savePin).toBeUndefined();
    expect(prefs.PIN_KEY).toBeUndefined();
  });
});
