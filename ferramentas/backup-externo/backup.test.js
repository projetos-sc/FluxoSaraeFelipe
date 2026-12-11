import { describe, it, expect } from "vitest";
import { buildBackup, brasiliaDate, backupFileNames } from "./backup.mjs";
import viteConfig from "./vite.config.mjs";
import { sampleData } from "../../src/test/fixtures";
import { toDocs } from "../../src/lib/store/schema";
import { clonePersistedData } from "../../src/lib/localBackup";

const docsOf = (data) => new Map(toDocs(data));

describe("backup externo: buildBackup", () => {
  it("formato novo: remonta os dados a partir dos documentos e ignora o marcador", () => {
    const data = sampleData();
    const v2 = docsOf(data);
    v2.set("meta", { version: 2, migratedAt: "2026-12-11T10:00:00Z" });
    const r = buildBackup({ legacy: { transactions: [] }, v2 });
    expect(r.format).toBe("v2");
    expect(r.data.transactions).toHaveLength(data.transactions.length);
    expect(r.counts.transactions).toBe(data.transactions.length);
    expect(r.data).toEqual(JSON.parse(JSON.stringify(r.data)));
  });

  it("formato antigo: usa o documento antigo quando não há marcador", () => {
    const data = clonePersistedData(sampleData());
    const r = buildBackup({ legacy: data, v2: new Map() });
    expect(r.format).toBe("legacy");
    expect(r.data.transactions).toHaveLength(data.transactions.length);
  });

  it("se o marcador existe, o documento antigo é ignorado (vale o formato novo)", () => {
    const novo = sampleData();
    const antigo = { ...clonePersistedData(sampleData()), transactions: [] };
    const v2 = docsOf(novo); v2.set("meta", { version: 2 });
    expect(buildBackup({ legacy: antigo, v2 }).data.transactions).toHaveLength(novo.transactions.length);
  });

  it("recusa gerar backup vazio ou sem nenhuma fonte (nunca grava um arquivo vazio por cima da história)", () => {
    expect(() => buildBackup({ legacy: null, v2: new Map() })).toThrow(/nenhum dado/i);
    expect(() => buildBackup({ legacy: { transactions: [], cards: [] }, v2: new Map() })).toThrow(/vazi/i);
    const v2 = new Map([["meta", { version: 2 }]]);
    expect(() => buildBackup({ legacy: null, v2 })).toThrow(/vazi/i);
  });

  it("ignora documentos desconhecidos em v2", () => {
    const v2 = docsOf(sampleData()); v2.set("meta", { version: 2 }); v2.set("lixo-qualquer", { items: { a: 1 }, fields: {} });
    expect(buildBackup({ legacy: null, v2 }).data.transactions.length).toBeGreaterThan(0);
  });

  it("o bruto guarda os documentos como estão", () => {
    const v2 = docsOf(sampleData()); v2.set("meta", { version: 2 });
    const r = buildBackup({ legacy: { a: 1, transactions: [{ id: "x" }] }, v2 });
    expect(Object.keys(r.raw.v2)).toContain("core");
    expect(r.raw.legacy).toEqual({ a: 1, transactions: [{ id: "x" }] });
  });
});

describe("backup externo: datas e nomes", () => {
  it("usa a data de Brasília, não a de UTC", () => {
    expect(brasiliaDate(new Date("2026-12-12T01:30:00Z"))).toBe("2026-12-11");
    expect(brasiliaDate(new Date("2026-12-12T03:00:00Z"))).toBe("2026-12-12");
  });
  it("nomes dos arquivos", () => {
    expect(backupFileNames("2026-12-11")).toEqual({ app: "backup-2026-12-11.json", raw: "bruto-2026-12-11.json" });
  });
});

describe("backup externo: isolamento do site", () => {
  // No repositório privado a ferramenta fica dentro de uma cópia do site, cujo postcss.config.js exige o tailwindcss,
  // e só as dependências da ferramenta são instaladas. Sem este PostCSS inline, o vite-node tenta carregar a
  // configuração do site e a rotina falha ("Cannot find module 'tailwindcss'"), às vezes só na primeira execução.
  it("o vite-node da ferramenta usa um PostCSS inline e nunca procura o postcss.config.js do site", () => {
    expect(viteConfig.css.postcss).toEqual({ plugins: [] });
  });
});

