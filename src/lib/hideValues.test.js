import { describe, it, expect, beforeEach } from "vitest";
import { loadHideValues, saveHideValues, HIDE_VALUES_KEY } from "./prefs";

describe("ocultar valores", () => {
  beforeEach(() => localStorage.clear());

  it("começa mostrando os valores", () => {
    expect(loadHideValues()).toBe(false);
  });

  it("lembra a escolha neste aparelho", () => {
    saveHideValues(true);
    expect(localStorage.getItem(HIDE_VALUES_KEY)).toBe("1");
    expect(loadHideValues()).toBe(true);
    saveHideValues(false);
    expect(loadHideValues()).toBe(false);
  });
});
