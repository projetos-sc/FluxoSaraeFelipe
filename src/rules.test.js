import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(__dirname, "..");
const rules = readFileSync(resolve(root, "firestore.rules"), "utf8");
const guideDir = resolve(root, "docs/seguranca");
const guide = readFileSync(resolve(guideDir, "passo-a-passo.md"), "utf8");
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g;

describe("firestore.rules", () => {
  it("usa marcadores no lugar dos e-mails", () => {
    expect(rules).toContain("__EMAIL_FELIPE__");
    expect(rules).toContain("__EMAIL_SARA__");
  });
  it("exige login e e-mail verificado", () => {
    expect(rules).toContain("request.auth != null");
    expect(rules).toContain("email_verified == true");
    expect(rules).toContain("rules_version = '2'");
  });
  it("tem uma única regra de acesso", () => {
    expect(rules.match(/match \/\{document=\*\*\}/g)).toHaveLength(1);
    expect(rules).not.toMatch(/if\s+true/);
  });
  it("não contém e-mail real", () => {
    expect(rules.match(EMAIL) || []).toEqual([]);
  });
});

describe("docs/seguranca", () => {
  it("passo a passo cita domínio, backup e como voltar atrás", () => {
    expect(guide).toContain("projetos-sc.github.io");
    expect(guide.toLowerCase()).toContain("backup");
    expect(guide.toLowerCase()).toContain("voltar atrás");
  });
  it("nenhum arquivo da pasta contém e-mail real", () => {
    for (const f of readdirSync(guideDir)) {
      const text = readFileSync(resolve(guideDir, f), "utf8");
      expect(text.match(EMAIL) || [], f).toEqual([]);
    }
  });
});
