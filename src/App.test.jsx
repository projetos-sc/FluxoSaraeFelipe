import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({
  authCb: null,
  snap: null,
  setDoc: vi.fn(async () => {}),
  signInWithPopup: vi.fn(async () => ({})),
  signOut: vi.fn(async () => {}),
}));

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth, cb) => { h.authCb = cb; return () => {}; },
  signInWithPopup: h.signInWithPopup,
  signInWithRedirect: vi.fn(async () => {}),
  signOut: h.signOut,
  getAuth: vi.fn(),
  GoogleAuthProvider: class { setCustomParameters() {} },
}));
vi.mock("firebase/firestore", () => ({
  doc: (...a) => ({ path: a.slice(1).join("/") }),
  setDoc: h.setDoc,
  getDoc: vi.fn(async () => ({ exists: () => false })),
  onSnapshot: vi.fn((ref, ok, err) => { h.snap = { ok, err }; return () => {}; }),
  getFirestore: vi.fn(),
}));
vi.mock("./lib/firebase", () => ({
  auth: { id: "auth" },
  db: { id: "db" },
  appId: "teste-app",
  googleProvider: {},
  LEGACY_APP_IDS: [],
}));

import App from "./App";
import { DEFAULT_STATE } from "./dataConfig";
import { onSnapshot } from "firebase/firestore";

const USER_A = { email: "teste@exemplo.test", uid: "u1" };
const USER_B = { email: "outra@exemplo.test", uid: "u2" };

function existingDoc(profileName = "ZZPerfilA") {
  const data = {
    ...DEFAULT_STATE,
    profiles: [{ key: "p1", name: profileName }, { key: "p2", name: "Sara" }, { key: "p3", name: "Outros" }],
    transactions: [{ id: "t1", profile: "p1", type: "expense", description: "Mercado", amount: 10, date: "2026-12-01", month: "2026-12", status: "paid", categoryId: "", accountId: "" }],
  };
  return { exists: () => true, data: () => data };
}

beforeEach(() => {
  h.authCb = null; h.snap = null;
  h.setDoc.mockClear(); h.signInWithPopup.mockClear(); h.signOut.mockClear();
  onSnapshot.mockClear();
  localStorage.clear();
});

const loginAs = (u) => act(() => { h.authCb(u); });

describe("App: acesso", () => {
  it("sem usuário mostra o login e não assina o Firestore", async () => {
    render(<App />);
    await loginAs(null);
    expect(screen.getByRole("button", { name: /Entrar com Google/ })).toBeTruthy();
    expect(screen.queryByText(/DESBLOQUEAR PAINEL/)).toBeNull();
    expect(onSnapshot).not.toHaveBeenCalled();
  });

  it("clicar em Entrar com Google chama o popup", async () => {
    render(<App />);
    await loginAs(null);
    fireEvent.click(screen.getByRole("button", { name: /Entrar com Google/ }));
    await waitFor(() => expect(h.signInWithPopup).toHaveBeenCalledTimes(1));
  });

  it("permission-denied: mostra acesso negado com o e-mail e nunca grava", async () => {
    render(<App />);
    await loginAs(USER_A);
    await act(async () => { h.snap.err({ code: "permission-denied" }); });
    expect(screen.getByText("Esta conta não tem acesso a este painel.")).toBeTruthy();
    expect(screen.getByText("teste@exemplo.test")).toBeTruthy();
    expect(h.setDoc).not.toHaveBeenCalled();
    expect(screen.queryByText("Mercado")).toBeNull();
  });

  it("erro de rede: mostra tentar de novo e nunca grava", async () => {
    render(<App />);
    await loginAs(USER_A);
    await act(async () => { h.snap.err({ code: "unavailable" }); });
    expect(screen.getByText(/Não foi possível carregar seus dados/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeTruthy();
    expect(h.setDoc).not.toHaveBeenCalled();
  });

  it("documento existente: o painel abre direto, sem PIN", async () => {
    render(<App />);
    await loginAs(USER_A);
    await act(async () => { h.snap.ok(existingDoc()); });
    await waitFor(() => expect(screen.getAllByText(/ZZPerfilA/).length).toBeGreaterThan(0));
    expect(screen.queryByText(/DESBLOQUEAR PAINEL/)).toBeNull();
  });

  it("trocar de conta não deixa dados da anterior na tela", async () => {
    render(<App />);
    await loginAs(USER_A);
    await act(async () => { h.snap.ok(existingDoc()); });
    await waitFor(() => expect(screen.getAllByText(/ZZPerfilA/).length).toBeGreaterThan(0));
    await loginAs(null);
    expect(screen.queryByText(/ZZPerfilA/)).toBeNull();
    await loginAs(USER_B);
    expect(screen.queryByText(/ZZPerfilA/)).toBeNull();
    expect(screen.getByText("Verificando acesso…")).toBeTruthy();
  });

  it("remove o PIN antigo do aparelho ao abrir", async () => {
    localStorage.setItem("fluxo-casal-pin", "1234");
    render(<App />);
    expect(localStorage.getItem("fluxo-casal-pin")).toBeNull();
  });
});
