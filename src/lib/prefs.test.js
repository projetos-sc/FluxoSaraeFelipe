import { describe, it, expect, beforeEach, vi } from "vitest";
import { loadProfileFilter, saveProfileFilter, PROFILE_KEY } from "./prefs";

beforeEach(() => localStorage.clear());

describe("perfil lembrado neste aparelho", () => {
  it("sem nada guardado abre em Juntos", () => expect(loadProfileFilter()).toBe("all"));
  it("guarda e devolve o perfil escolhido", () => {
    saveProfileFilter("p2");
    expect(localStorage.getItem(PROFILE_KEY)).toBe("p2");
    expect(loadProfileFilter()).toBe("p2");
    saveProfileFilter("all");
    expect(loadProfileFilter()).toBe("all");
  });
  it.each([["lixo"], [""], ["p"], ["P1"], ["p1; drop"], ["__proto__"]])("valor inválido %j vira Juntos", (v) => {
    localStorage.setItem(PROFILE_KEY, v);
    expect(loadProfileFilter()).toBe("all");
  });
  it("localStorage indisponível não quebra", () => {
    const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("bloqueado"); });
    const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("bloqueado"); });
    expect(loadProfileFilter()).toBe("all");
    expect(() => saveProfileFilter("p1")).not.toThrow();
    get.mockRestore(); set.mockRestore();
  });
});
