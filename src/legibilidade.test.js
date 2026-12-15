import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";

function sources(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === "test" ? [] : sources(p);
    return /\.jsx$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });
}

describe("legibilidade: nenhum texto minúsculo", () => {
  it("não há text-[9px] nem text-[10px] em nenhuma tela ou componente", () => {
    const bad = sources("src").filter((f) => /text-\[(9|10)px\]/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
  it("text-[11px] só existe nos rótulos da barra de abas do celular (App.jsx)", () => {
    const bad = sources("src").filter((f) => !f.endsWith("App.jsx") && /text-\[11px\]/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
  it("o campo de data não força o esquema de cor claro (senão fica branco no tema escuro)", () => {
    expect(readFileSync("src/theme.js", "utf8")).not.toMatch(/colorScheme:\s*"light"/);
    expect(readFileSync("src/SettingsCenter.jsx", "utf8")).not.toMatch(/colorScheme:\s*"light"/);
  });
});
