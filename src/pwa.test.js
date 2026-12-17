import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "fs";

const read = (p) => readFileSync(p, "utf-8");
const manifest = () => JSON.parse(read("public/manifest.webmanifest"));
// Largura e altura gravadas no cabeçalho (IHDR) de um PNG.
const pngSize = (p) => {
  const b = readFileSync(p);
  expect(b.subarray(1, 4).toString()).toBe("PNG");
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe("instalar no celular (manifesto e ícones)", () => {
  it("o manifesto traz nome, início relativo e modo de app", () => {
    const m = manifest();
    expect(m.name).toBe("Fluxo do Casal");
    expect(m.short_name).toBe("Fluxo");
    expect(m.lang).toBe("pt-BR");
    // O site mora em /FluxoSaraeFelipe/ no GitHub Pages: caminhos relativos.
    expect(m.start_url).toBe("./");
    expect(m.scope).toBe("./");
    expect(m.display).toBe("standalone");
    expect(m.theme_color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(m.background_color).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  it("os ícones 192, 512 e o maskable existem com o tamanho declarado", () => {
    const { icons } = manifest();
    const find = (size, purpose) =>
      icons.find((i) => i.sizes === `${size}x${size}` && i.purpose === purpose);
    for (const [size, purpose] of [[192, "any"], [512, "any"], [512, "maskable"]]) {
      const icon = find(size, purpose);
      expect(icon, `${size} ${purpose}`).toBeTruthy();
      expect(icon.type).toBe("image/png");
      expect(icon.src.startsWith("./")).toBe(true);
      const path = `public/${icon.src.slice(2)}`;
      expect(existsSync(path)).toBe(true);
      expect(pngSize(path)).toEqual([size, size]);
    }
  });

  it("o ícone do iPhone tem 180x180", () => {
    expect(pngSize("public/apple-touch-icon.png")).toEqual([180, 180]);
  });

  it("o index.html liga o manifesto, o ícone do iPhone e a cor da barra", () => {
    const html = read("index.html");
    expect(html).toMatch(/<link rel="manifest" href="manifest\.webmanifest"/);
    expect(html).toMatch(/<link rel="apple-touch-icon" href="apple-touch-icon\.png"/);
    expect(html).toMatch(/<meta name="theme-color" content="#[0-9A-Fa-f]{6}"/);
    expect(html).toMatch(/<meta name="apple-mobile-web-app-capable" content="yes"/);
    expect(html).toMatch(/<meta name="apple-mobile-web-app-title" content="Fluxo"/);
    // Sem viewport-fit=cover: o cabeçalho fixo não tem margem para o entalhe do iPhone.
    expect(html).not.toMatch(/viewport-fit=cover/);
  });

  it("a cor do tema do manifesto é a mesma do index.html", () => {
    const html = read("index.html");
    const fromHtml = html.match(/name="theme-color" content="(#[0-9A-Fa-f]{6})"/)[1];
    expect(fromHtml.toLowerCase()).toBe(manifest().theme_color.toLowerCase());
  });
});
