import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";

const all = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? (n === "test" ? [] : all(p)) : /\.(jsx?|html|css)$/.test(n) && !/\.test\./.test(n) ? [p] : [];
});

describe("acabamento", () => {
  it("as fontes vêm do próprio site: nada carrega do Google Fonts", () => {
    const bad = [...all("src"), "index.html"].filter((f) => /fonts\.(googleapis|gstatic)\.com/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
  it("Inter e Source Serif 4 são importadas do pacote local", () => {
    const main = readFileSync("src/main.jsx", "utf8");
    expect(main).toMatch(/@fontsource\/inter\/latin-400\.css/);
    expect(main).toMatch(/@fontsource\/inter\/latin-700\.css/);
    expect(main).toMatch(/@fontsource\/source-serif-4\/latin-700\.css/);
  });
  it("respeita 'reduzir movimento' do sistema", () => {
    const css = readFileSync("src/index.css", "utf8");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    expect(css).toMatch(/animation-duration:\s*0\.01ms\s*!important/);
  });
  it("não sobra nenhum emoji de status na interface", () => {
    const rx = /[\u2705\u26A0\u23F3\u2601\u2B50\u{1F300}-\u{1FAFF}]/u;
    const bad = all("src").filter((f) => /\.jsx$/.test(f) && rx.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});
