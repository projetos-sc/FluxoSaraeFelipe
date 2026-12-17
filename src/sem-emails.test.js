import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";

// O repositório é público: nenhum endereço de e-mail real pode estar nos arquivos versionados.
const PROVEDORES = /[A-Za-z0-9._%+-]+@(gmail|googlemail|hotmail|outlook|yahoo|icloud|live|bol|uol)\.com(\.br)?/i;
const IGNORAR = new Set(["node_modules", ".git", "dist", ".superpowers"]);

function arquivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    if (IGNORAR.has(n)) return [];
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return arquivos(p);
    return /\.(jsx?|mjs|cjs|json|md|yml|yaml|rules|html|css|txt)$/.test(n) && n !== "package-lock.json" ? [p] : [];
  });
}

describe("repositório público sem e-mails reais", () => {
  it("nenhum arquivo versionado contém e-mail de provedor comum", () => {
    const achados = arquivos(".").filter((f) => PROVEDORES.test(readFileSync(f, "utf8")));
    expect(achados).toEqual([]);
  });

  it("o firestore.rules libera por UID (28 caracteres) e não usa e-mail", () => {
    const regras = readFileSync("firestore.rules", "utf8");
    expect(regras).not.toMatch(/token\.email\b/);
    const lista = regras.match(/request\.auth\.uid in \[([^\]]*)\]/);
    expect(lista).not.toBeNull();
    const uids = [...lista[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(uids).toHaveLength(2);
    for (const uid of uids) expect(uid).toMatch(/^[A-Za-z0-9]{28}$/);
  });
});
