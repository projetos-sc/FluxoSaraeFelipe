// Testa as regras REAIS do arquivo firestore.rules no emulador, sem escrever e-mails de verdade aqui:
// a lista de e-mails do arquivo é trocada por e-mails de teste antes de carregar as regras.
import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { setRules, clearData, emulatorUrl, fakeJwt, PROJECT, OPEN_RULES } from "./test/emulator";

const A = "felipe@exemplo.test";
const B = "sara@exemplo.test";
const source = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
const inList = /request\.auth\.token\.email in \[[^\]]*\]/;

function testRules() {
  expect(source).toMatch(inList); // se a forma do arquivo mudar (por exemplo, para UIDs), este teste avisa
  return source.replace(inList, `request.auth.token.email in ['${A}', '${B}']`);
}

const url = (path) => `${emulatorUrl}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`;
const DOC = "artifacts/fluxo/public/data/finances/shared_state";
const V2 = "artifacts/fluxo/public/data/v2/core";
const headers = (jwt) => ({ "Content-Type": "application/json", ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}) });
const body = JSON.stringify({ fields: { x: { stringValue: "a" } } });
const write = (path, jwt) => fetch(url(path), { method: "PATCH", headers: headers(jwt), body }).then((r) => r.status);
const read = (path, jwt) => fetch(url(path), { headers: headers(jwt) }).then((r) => r.status);
const user = (email, extra = {}) => fakeJwt({ uid: "u-" + email, email, email_verified: true, ...extra });

describe("firestore.rules (regras reais)", () => {
  beforeAll(async () => { await setRules(testRules()); });
  beforeEach(async () => { await clearData(); await setRules(OPEN_RULES); await write(DOC, null); await setRules(testRules()); });

  it("sem login não lê nem grava", async () => {
    expect(await read(DOC, null)).toBe(403);
    expect(await write(DOC, null)).toBe(403);
  });

  it("conta Google autorizada e verificada lê e grava (formato antigo e novo)", async () => {
    for (const email of [A, B]) {
      expect(await write(DOC, user(email))).toBe(200);
      expect(await read(DOC, user(email))).toBe(200);
      expect(await write(V2, user(email))).toBe(200);
    }
  });

  it("e-mail autorizado mas NÃO verificado é negado", async () => {
    const jwt = user(A, { email_verified: false });
    expect(await read(DOC, jwt)).toBe(403);
    expect(await write(DOC, jwt)).toBe(403);
  });

  it("outra conta Google e conta anônima são negadas", async () => {
    expect(await read(DOC, user("estranho@exemplo.test"))).toBe(403);
    expect(await write(DOC, user("estranho@exemplo.test"))).toBe(403);
    const anon = fakeJwt({ uid: "anon1", firebase: { sign_in_provider: "anonymous" } });
    expect(await read(DOC, anon)).toBe(403);
    expect(await write(DOC, anon)).toBe(403);
  });

  it("fora de artifacts tudo é negado, até para a conta autorizada", async () => {
    expect(await write("outra/coisa", user(A))).toBe(403);
    expect(await read("outra/coisa", user(A))).toBe(403);
  });
});
