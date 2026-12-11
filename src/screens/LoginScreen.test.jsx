import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import LoginScreen from "./LoginScreen";

function setup(props = {}) {
  const handlers = { onSignIn: vi.fn(), onSignOut: vi.fn(), onRetry: vi.fn(), toggleTheme: vi.fn() };
  render(<LoginScreen status="signedOut" theme="light" {...handlers} {...props} />);
  return handlers;
}

describe("LoginScreen", () => {
  it("signedOut: mostra o título e entra com Google", () => {
    const h = setup();
    expect(screen.getByText("Fluxo do Casal")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Entrar com Google/ }));
    expect(h.onSignIn).toHaveBeenCalledTimes(1);
  });

  it("signedOut: mostra o texto do erro quando vier", () => {
    setup({ error: "Não foi possível entrar. Tente de novo." });
    expect(screen.getByText("Não foi possível entrar. Tente de novo.")).toBeTruthy();
  });

  it("signingIn: botão desabilitado com Entrando…", () => {
    setup({ status: "signingIn" });
    const btn = screen.getByRole("button", { name: /Entrando…/ });
    expect(btn.disabled).toBe(true);
  });

  it("checking: só texto, nenhum botão além do tema", () => {
    setup({ status: "checking" });
    expect(screen.getByText("Verificando acesso…")).toBeTruthy();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button").getAttribute("aria-label")).toMatch(/tema/i);
  });

  it("denied: mostra o e-mail e troca de conta", () => {
    const h = setup({ status: "denied", email: "teste@exemplo.test" });
    expect(screen.getByText("Esta conta não tem acesso a este painel.")).toBeTruthy();
    expect(screen.getByText("teste@exemplo.test")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Trocar de conta" }));
    expect(h.onSignOut).toHaveBeenCalledTimes(1);
  });

  it("denied sem e-mail não quebra", () => {
    setup({ status: "denied" });
    expect(screen.getByText("Esta conta não tem acesso a este painel.")).toBeTruthy();
  });

  it("error: tenta de novo e sai", () => {
    const h = setup({ status: "error" });
    expect(screen.getByText("Não foi possível carregar seus dados. Verifique a conexão.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    fireEvent.click(screen.getByRole("button", { name: "Sair" }));
    expect(h.onRetry).toHaveBeenCalledTimes(1);
    expect(h.onSignOut).toHaveBeenCalledTimes(1);
  });
});
