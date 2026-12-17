import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { THEMES } from "./theme";

// Contraste WCAG entre duas cores "#RRGGBB".
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("cor de aviso (âmbar)", () => {
  for (const name of ["light", "dark"]) {
    it(`o tema ${name} define --c-warn com contraste de texto (4,5:1) sobre o papel e a superfície`, () => {
      const t = THEMES[name];
      expect(t["--c-warn"]).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(contrast(t["--c-warn"], t["--c-paper"])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t["--c-warn"], t["--c-surface"])).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("o painel de backups usa a cor de aviso, não a de despesa, nos alertas", () => {
    const src = readFileSync("src/components/BackupStatus.jsx", "utf-8");
    expect(src).toMatch(/--c-warn/);
    expect(src).not.toMatch(/warn \? EXPENSE/);
  });
});
