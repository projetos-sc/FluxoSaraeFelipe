import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

const deploy = readFileSync(".github/workflows/deploy.yml", "utf-8");

// Corpo de um job (do "  nome:" até o próximo job ou o fim do arquivo).
const job = (name) => {
  const m = deploy.match(new RegExp(`^  ${name}:\\n([\\s\\S]*?)(?=^  \\w[\\w-]*:\\n|$(?![\\s\\S]))`, "m"));
  return m ? m[1] : null;
};

describe("deploy para o GitHub Pages: build e deploy em jobs separados", () => {
  it("existem os jobs build e deploy", () => {
    expect(job("build")).not.toBeNull();
    expect(job("deploy")).not.toBeNull();
  });

  it("o build testa, compila e envia o artefato; não publica", () => {
    const b = job("build");
    expect(b).toMatch(/npm ci/);
    expect(b).toMatch(/npm test/);
    expect(b).toMatch(/vite build --base=\.\//);
    expect(b).toMatch(/actions\/upload-pages-artifact@/);
    expect(b).not.toMatch(/deploy-pages/);
    expect(b).not.toMatch(/environment:/);
  });

  it("o deploy depende do build, usa o ambiente github-pages e só publica o artefato", () => {
    const d = job("deploy");
    expect(d).toMatch(/needs: build/);
    expect(d).toMatch(/name: github-pages/);
    expect(d).toMatch(/actions\/deploy-pages@/);
    expect(d).not.toMatch(/upload-pages-artifact/);
    expect(d).not.toMatch(/npm /);
  });

  it("só o deploy tem permissão de escrever no Pages e no token de identidade", () => {
    expect(job("build")).not.toMatch(/pages: write|id-token: write/);
    const d = job("deploy");
    expect(d).toMatch(/pages: write/);
    expect(d).toMatch(/id-token: write/);
  });

  it("continua disparando só em push na main, sem cancelar um deploy em andamento", () => {
    expect(deploy).toMatch(/on:\n  push:\n    branches: \["main"\]/);
    expect(deploy).toMatch(/group: "pages"\n  cancel-in-progress: false/);
  });
});
