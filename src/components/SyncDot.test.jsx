import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import SyncDot from "./SyncDot";

describe("SyncDot", () => {
  it.each([
    ["synced", "Nuvem sincronizada"],
    ["saving", "Sincronizando…"],
    ["connecting", "Conectando…"],
    ["error", "Erro de conexão"],
    [undefined, "Nuvem sincronizada"],
  ])("status %s tem o texto acessível %s", (status, label) => {
    render(<SyncDot status={status} />);
    const dot = screen.getByRole("status");
    expect(dot.getAttribute("aria-label")).toBe(label);
    expect(dot.getAttribute("title")).toBe(label);
  });
  it("estado visual: ok, em andamento (pisca) e erro", () => {
    const stateOf = (status) => { const { unmount } = render(<SyncDot status={status} />); const el = screen.getByRole("status"); const out = [el.getAttribute("data-state"), el.className.includes("animate-pulse")]; unmount(); return out; };
    expect(stateOf("synced")).toEqual(["ok", false]);
    expect(stateOf("saving")).toEqual(["busy", true]);
    expect(stateOf("connecting")).toEqual(["busy", true]);
    expect(stateOf("error")).toEqual(["error", false]);
  });
});
