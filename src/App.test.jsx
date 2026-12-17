import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, waitFor, fireEvent } from "@testing-library/react";

const h = vi.hoisted(() => ({
  authCb: null,
  snap: null,
  setDoc: vi.fn(async () => {}),
  getDoc: vi.fn(async () => ({ exists: () => false })),
  getDocFromServer: vi.fn(async () => ({ exists: () => false })),
  signOut: vi.fn(async () => {}),
  clearCache: vi.fn(async () => false),
}));

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_a, cb) => { h.authCb = cb; return () => {}; },
  signInWithPopup: vi.fn(),
  signInWithRedirect: vi.fn(),
  signOut: h.signOut,
  getAuth: vi.fn(),
  GoogleAuthProvider: class { setCustomParameters() {} },
}));
vi.mock("firebase/firestore", () => ({
  doc: (...a) => ({ path: a.slice(1).join("/") }),
  setDoc: h.setDoc,
  getDoc: h.getDoc,
  getDocFromServer: h.getDocFromServer,
  getDocsFromServer: vi.fn(async () => ({ docs: [] })),
  writeBatch: vi.fn(),
  FieldPath: class { constructor(...s) { this.s = s; } },
  deleteField: () => ({}),
  collection: (...a) => ({ path: a.slice(1).join("/") }),
  getDocs: vi.fn(async () => ({ docs: [] })),
  deleteDoc: vi.fn(async () => {}),
  onSnapshot: vi.fn((ref, ...rest) => { if (typeof rest[0] !== "function") rest.shift(); h.snap = { ok: rest[0], err: rest[1] }; return () => {}; }),
  getFirestore: vi.fn(),
}));
vi.mock("./lib/firebase", () => ({ auth: { id: "a" }, db: { id: "d" }, appId: "teste", LEGACY_APP_IDS: [], clearFirestoreCache: h.clearCache }));

import App from "./App";
import { DEFAULT_STATE } from "./dataConfig";
import { LOCAL_GOOD_BACKUP_KEY } from "./lib/localBackup";
import { todayStr } from "./lib/dates";
import { LAST_EXPORT_KEY } from "./lib/exportReminder";
import { toDocs } from "./lib/store/schema";
import { migrateData } from "./dataConfig";

const A = { email: "a@exemplo.test", uid: "uA", isAnonymous: false };
const B = { email: "b@exemplo.test", uid: "uB", isAnonymous: false };
const login = async (u) => { await act(async () => { h.authCb(u); }); };

function docWith(profileName, withTx = true) {
  const data = {
    ...DEFAULT_STATE,
    profiles: [{ key: "p1", name: profileName }, { key: "p2", name: "Sara" }, { key: "p3", name: "Outros" }],
    transactions: withTx ? [{ id: "t1", profile: "p1", type: "expense", description: "Mercado", amount: 10, date: "2026-12-01", month: "2026-12", status: "paid" }] : [],
  };
  return { exists: () => true, data: () => data, metadata: { fromCache: false } };
}
const missing = (fromCache) => ({ exists: () => false, data: () => undefined, metadata: { fromCache } });

beforeEach(() => {
  h.authCb = null; h.snap = null;
  h.setDoc.mockClear(); h.getDoc.mockReset(); h.getDoc.mockResolvedValue({ exists: () => false });
  h.getDocFromServer.mockReset(); h.getDocFromServer.mockResolvedValue({ exists: () => false });
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

describe("carga sem rede", () => {
  it("snapshot vazio vindo do cache NÃO cria nem recupera nada na nuvem", async () => {
    localStorage.setItem(LOCAL_GOOD_BACKUP_KEY, JSON.stringify(docWith("ZZLocal").data()));
    render(<App />);
    await login(A);
    await act(async () => { h.snap.ok(missing(true)); });
    expect(h.setDoc).not.toHaveBeenCalled();
    expect(screen.queryByText(/ZZLocal/)).toBeNull();
  });

  it("documento EXISTENTE vindo do cache (possivelmente velho) não vira dado nem escrita", async () => {
    render(<App />);
    await login(A);
    const doc = docWith("ZZDoCache");
    await act(async () => { h.snap.ok({ ...doc, metadata: { fromCache: true } }); });
    expect(screen.queryByText(/ZZDoCache/)).toBeNull();
    expect(h.setDoc).not.toHaveBeenCalled();
  });

  it("o mesmo documento vindo do servidor depois do cache é carregado", async () => {
    render(<App />);
    await login(A);
    await act(async () => { h.snap.ok({ ...docWith("ZZDoServidor"), metadata: { fromCache: true } }); });
    await act(async () => { h.snap.ok(docWith("ZZDoServidor")); });
    await waitFor(() => expect(screen.getAllByText(/ZZDoServidor/).length).toBeGreaterThan(0));
  });

  it("sem resposta do servidor em 15 s mostra erro com Tentar de novo", async () => {
    vi.useFakeTimers();
    render(<App />);
    await login(A);
    await act(async () => { h.snap.ok(missing(true)); });
    await act(async () => { vi.advanceTimersByTime(16000); });
    expect(screen.getByText(/Não foi possível carregar seus dados/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeTruthy();
    expect(h.setDoc).not.toHaveBeenCalled();
  });

  it("documento realmente novo (resposta do servidor) continua sendo criado", async () => {
    render(<App />);
    await login(A);
    await act(async () => { h.snap.ok(missing(false)); });
    await waitFor(() => expect(h.setDoc).toHaveBeenCalledTimes(1));
  });
});

describe("troca de conta", () => {
  it("carga em andamento da conta anterior não aparece nem grava na nova", async () => {
    let release;
    h.getDoc.mockImplementation(() => new Promise((res) => { release = () => res({ exists: () => true, data: () => docWith("ZZPerfilA").data() }); }));
    render(<App />);
    await login(A);
    // doc da conta A existe mas vazio: o hydrate consulta o backup (getDoc pendente)
    await act(async () => { h.snap.ok(docWith("x", false)); });
    await login(B);
    await act(async () => { release(); });
    expect(screen.queryByText(/ZZPerfilA/)).toBeNull();
    expect(h.setDoc).not.toHaveBeenCalled();
  });
});

describe("backups locais", () => {
  const seed = () => localStorage.setItem(LOCAL_GOOD_BACKUP_KEY, JSON.stringify(docWith("ZZLocal").data()));

  it("sair apaga os backups do aparelho", async () => {
    render(<App />);
    await login(A);
    seed();
    await login(null);
    expect(localStorage.getItem(LOCAL_GOOD_BACKUP_KEY)).toBeNull();
  });

  it("sair também apaga o cache do Firestore neste aparelho", async () => {
    h.clearCache.mockClear();
    render(<App />);
    await login(A);
    expect(h.clearCache).not.toHaveBeenCalled();
    await login(null);
    expect(h.clearCache).toHaveBeenCalledTimes(1);
  });

  it("abrir o app sem sessão não apaga o cache do Firestore", async () => {
    h.clearCache.mockClear();
    render(<App />);
    await login(null);
    expect(h.clearCache).not.toHaveBeenCalled();
  });

  it("trocar de conta apaga os backups da anterior", async () => {
    render(<App />);
    await login(A);
    seed();
    await login(B);
    expect(localStorage.getItem(LOCAL_GOOD_BACKUP_KEY)).toBeNull();
  });

  it("abrir o app sem sessão NÃO apaga o backup (recuperação offline)", async () => {
    seed();
    render(<App />);
    await login(null);
    expect(localStorage.getItem(LOCAL_GOOD_BACKUP_KEY)).not.toBeNull();
  });
});

describe("backup diário", () => {
  const backupWrites = () => h.setDoc.mock.calls.filter(([ref]) => String(ref.path).includes("/backups/"));

  it("grava uma cópia do dia ao abrir com dados, e só uma por dia", async () => {
    render(<App />);
    await login(A);
    await act(async () => { h.snap.ok(docWith("ZZPerfilA")); });
    await waitFor(() => expect(backupWrites()).toHaveLength(1));
    expect(backupWrites()[0][0].path).toMatch(new RegExp(`/backups/${todayStr()}$`));
    await act(async () => { h.snap.ok(docWith("ZZPerfilA")); });
    await act(async () => { await Promise.resolve(); });
    expect(backupWrites()).toHaveLength(1);
  });

  it("se o backup falhar, o painel abre normalmente", async () => {
    h.getDoc.mockRejectedValue(new Error("rede"));
    render(<App />);
    await login(A);
    await act(async () => { h.snap.ok(docWith("ZZPerfilA")); });
    await waitFor(() => expect(screen.getAllByText(/ZZPerfilA/).length).toBeGreaterThan(0));
  });

  it("se a cópia diária falhar, avisa na tela (uma vez por abertura) e o painel continua normal", async () => {
    h.getDoc.mockRejectedValue(new Error("rede"));
    render(<App />);
    await login(A);
    await act(async () => { h.snap.ok(docWith("ZZPerfilA")); });
    expect(await screen.findByText(/Não foi possível guardar a cópia diária/)).toBeTruthy();
    await waitFor(() => expect(screen.getAllByText(/ZZPerfilA/).length).toBeGreaterThan(0));
  });
});

describe("lembrete de exportar backup", () => {
  it("avisa depois de 7 dias e some ao clicar em Depois", async () => {
    localStorage.setItem(LAST_EXPORT_KEY, String(Date.now() - 10 * 24 * 60 * 60 * 1000));
    render(<App />);
    await login(A);
    await act(async () => { h.snap.ok(docWith("ZZPerfilA")); });
    await waitFor(() => expect(screen.getByText(/não exporta um backup/)).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Depois" }));
    expect(screen.queryByText(/não exporta um backup/)).toBeNull();
  });

  it("não avisa quando exportou há pouco", async () => {
    localStorage.setItem(LAST_EXPORT_KEY, String(Date.now() - 2 * 24 * 60 * 60 * 1000));
    render(<App />);
    await login(A);
    await act(async () => { h.snap.ok(docWith("ZZPerfilA")); });
    await waitFor(() => expect(screen.getAllByText(/ZZPerfilA/).length).toBeGreaterThan(0));
    expect(screen.queryByText(/não exporta um backup/)).toBeNull();
  });
});

describe("Conta em Ajustes", () => {
  it("mostra o e-mail e o botão Sair encerra a sessão", async () => {
    localStorage.setItem(LAST_EXPORT_KEY, String(Date.now() - 10 * 24 * 60 * 60 * 1000));
    h.signOut.mockClear();
    render(<App />);
    await login(A);
    await act(async () => { h.snap.ok(docWith("ZZPerfilA")); });
    fireEvent.click(await screen.findByRole("button", { name: "Exportar agora" }));
    expect(await screen.findByText("Conectado como a@exemplo.test")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sair" }));
    await waitFor(() => expect(h.signOut).toHaveBeenCalledTimes(1));
  });
});

describe("formato de armazenamento", () => {
  const cloudChanges = (name) => {
    const data = migrateData({
      profiles: [{ key: "p1", name }, { key: "p2", name: "Sara" }, { key: "p3", name: "Outros" }],
      transactions: [{ id: "t1", profileKey: "p1", date: "2026-12-05", description: "Salário", category: "Salário", direction: "in", amount: 5000, status: "received", bank: "Carteira" }],
    });
    const changes = [...toDocs(data)].map(([id, content]) => ({ type: "added", doc: { id, data: () => content } }));
    return { docChanges: () => changes, metadata: { fromCache: false, hasPendingWrites: false } };
  };

  it("com marcador no servidor usa o formato novo e não escreve no documento antigo", async () => {
    h.getDocFromServer.mockResolvedValue({ exists: () => true, data: () => ({ version: 2 }) });
    render(<App />);
    await login(A);
    await waitFor(() => expect(h.snap).not.toBeNull());
    await act(async () => { h.snap.ok(cloudChanges("ZZNuvemNova")); });
    expect((await screen.findAllByText(/ZZNuvemNova/)).length).toBeGreaterThan(0);
    const touched = [...h.setDoc.mock.calls, ...h.getDoc.mock.calls].map((c) => c[0]?.path || "");
    expect(touched.some((p) => p.includes("finances"))).toBe(false);
  });

  it("sem marcador usa o formato antigo (lê o documento único)", async () => {
    render(<App />);
    await login(A);
    await waitFor(() => expect(h.snap).not.toBeNull());
    await act(async () => { h.snap.ok(docWith("ZZAntigo")); });
    expect((await screen.findAllByText(/ZZAntigo/)).length).toBeGreaterThan(0);
  });

  it("falha de rede ao ler o marcador: tela de erro, nada é lido nem gravado", async () => {
    h.getDocFromServer.mockRejectedValue(Object.assign(new Error("offline"), { code: "unavailable" }));
    render(<App />);
    await login(A);
    expect(await screen.findByText(/Não foi possível carregar seus dados/)).toBeTruthy();
    expect(h.snap).toBeNull();
    expect(h.setDoc).not.toHaveBeenCalled();
  });

  it("formato novo: apagar o único lançamento funciona e Desfazer traz de volta", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-15T12:00:00-03:00"));
    h.getDocFromServer.mockResolvedValue({ exists: () => true, data: () => ({ version: 2 }) });
    render(<App />);
    await login(A);
    await waitFor(() => expect(h.snap).not.toBeNull());
    await act(async () => { h.snap.ok(cloudChanges("ZZUndo")); });
    fireEvent.click((await screen.findAllByText("Lançamentos"))[0]);
    fireEvent.click(await screen.findByTitle("Excluir lançamento"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    expect(await screen.findByText("Item apagado")).toBeTruthy();
    expect(screen.queryByTitle("Excluir lançamento")).toBeNull();
    expect(screen.queryByText("Alteração bloqueada para proteger seus dados.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    expect(await screen.findByTitle("Excluir lançamento")).toBeTruthy();
  });
});

describe("ocultar valores", () => {
  it("o olhinho oculta e mostra os valores, e lembra a escolha", async () => {
    render(<App />);
    await login(A);
    await act(async () => { h.snap.ok(docWith("Felipe")); });
    const hide = (await screen.findAllByRole("button", { name: "Ocultar valores" }))[0];
    expect(document.documentElement.dataset.privacy).toBe("shown");
    fireEvent.click(hide);
    expect(document.documentElement.dataset.privacy).toBe("hidden");
    expect(localStorage.getItem("fluxo-casal-hide-values")).toBe("1");
    const show = (await screen.findAllByRole("button", { name: "Mostrar valores" }))[0];
    fireEvent.click(show);
    expect(document.documentElement.dataset.privacy).toBe("shown");
    expect(localStorage.getItem("fluxo-casal-hide-values")).toBe("0");
  });
});

describe("perfil lembrado e status da nuvem", () => {
  const checked = () => screen.getAllByRole("radio").filter((r) => r.getAttribute("aria-checked") === "true").map((r) => r.textContent);
  async function openApp() {
    render(<App />);
    await login(A);
    await act(async () => { h.snap.ok(docWith("Felipe")); });
    await screen.findAllByRole("radiogroup", { name: "Perfil" });
  }

  it("sem nada guardado abre em Juntos", async () => {
    await openApp();
    expect(new Set(checked())).toEqual(new Set(["Juntos"]));
  });

  it("abre no último perfil usado neste aparelho", async () => {
    localStorage.setItem("fluxo-casal-profile", "p2");
    await openApp();
    expect(new Set(checked())).toEqual(new Set(["Sara"]));
  });

  it("trocar de perfil guarda a escolha só neste aparelho", async () => {
    await openApp();
    fireEvent.click(screen.getAllByRole("radio", { name: "Sara" })[0]);
    expect(localStorage.getItem("fluxo-casal-profile")).toBe("p2");
    expect(new Set(checked())).toEqual(new Set(["Sara"]));
    fireEvent.click(screen.getAllByRole("radio", { name: "Juntos" })[0]);
    expect(localStorage.getItem("fluxo-casal-profile")).toBe("all");
    expect(h.setDoc).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ profileFilter: expect.anything() }));
  });

  it("o degradê do título usa background-image, para o recorte no texto não se perder ao trocar de perfil", async () => {
    await openApp();
    const titles = screen.getAllByRole("heading", { name: "Fluxo do Casal" });
    expect(titles.length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole("radio", { name: "Sara" })[0]);
    for (const h1 of screen.getAllByRole("heading", { name: "Fluxo do Casal" })) {
      const style = h1.getAttribute("style") || "";
      expect(style).toMatch(/background-image:/);
      expect(style).not.toMatch(/(^|;\s*)background:/);
    }
  });

  it("o esquema de cor do navegador (seletor de data) acompanha o tema", async () => {
    await openApp();
    expect(document.documentElement.dataset.theme).toBe("light");
    fireEvent.click(screen.getAllByRole("button", { name: /tema|escuro|claro/i })[0]);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("perfil guardado que não existe mais volta para Juntos", async () => {
    localStorage.setItem("fluxo-casal-profile", "p7");
    await openApp();
    expect(new Set(checked())).toEqual(new Set(["Juntos"]));
    expect(localStorage.getItem("fluxo-casal-profile")).toBe("all");
  });

  it("o status da nuvem é um pontinho com texto acessível, sem a linha de emoji", async () => {
    await openApp();
    expect(screen.getAllByRole("status", { name: "Nuvem sincronizada" }).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Nuvem Sincronizada/)).toBeNull();
  });

  it("os formulários (modais) ficam dentro do bloco que define as cores do tema, também no escuro", async () => {
    localStorage.setItem("fluxo-casal-theme", "dark");
    render(<App />);
    await login(A);
    await act(async () => { h.snap.ok(docWith("Felipe")); });
    await screen.findAllByRole("radiogroup", { name: "Perfil" });
    // abre o menu "+" e escolhe Nova Despesa
    const abrir = (await screen.findAllByRole("button")).find((b) => /shadow-\[0_8px_24px/.test(b.className));
    fireEvent.click(abrir);
    fireEvent.click((await screen.findAllByText("Nova Despesa"))[0]);
    const titulo = await screen.findByRole("heading", { name: "Novo Lançamento" });
    let el = titulo, superficie = "";
    while (el && !superficie) { superficie = el.style?.getPropertyValue("--c-surface") || ""; el = el.parentElement; }
    expect(superficie).toBe("#1B1D15");
  });

  it("enquanto carrega, mostra um esqueleto da tela e avisa os leitores de tela", async () => {
    render(<App />);
    await login(A); // entrou, mas os dados ainda não chegaram
    const aviso = await screen.findByRole("status", { name: /carregando/i });
    expect(aviso).toBeTruthy();
    expect(document.querySelectorAll("[data-skeleton]").length).toBeGreaterThanOrEqual(3);
  });
});
