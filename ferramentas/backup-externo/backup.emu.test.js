// Roda o backup externo de verdade: dados gravados pelo SDK do app, lidos pelo SDK de administrador, no emulador.
import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { initializeApp as adminInit, deleteApp as adminDelete } from "firebase-admin/app";
import { getFirestore as adminDb } from "firebase-admin/firestore";
import { doc, setDoc } from "firebase/firestore";
import { openDb, setRules, clearData, OPEN_RULES, PROJECT } from "../../src/test/emulator";
import { sampleData } from "../../src/test/fixtures";
import { runMigration } from "../../src/lib/store/migrate";
import { clonePersistedData } from "../../src/lib/localBackup";
import { runBackup, APP_ID } from "./backup.mjs";

let web; let admin; let adminApp;
const legacyRef = () => doc(web.db, "artifacts", APP_ID, "public", "data", "finances", "shared_state");
const tmp = () => mkdtempSync(join(tmpdir(), "bk-"));

beforeAll(async () => {
  await setRules(OPEN_RULES);
  web = openDb();
  adminApp = adminInit({ projectId: PROJECT }, "bk" + Math.random().toString(36).slice(2));
  admin = adminDb(adminApp);
});
afterAll(async () => { await web.close(); await adminDelete(adminApp); });
beforeEach(async () => { await clearData(); });

describe("backup externo no emulador", () => {
  it("formato novo: gera os dois arquivos com os mesmos dados do app", async () => {
    const data = sampleData();
    await setDoc(legacyRef(), clonePersistedData(data));
    await runMigration({ db: web.db, appId: APP_ID, currentData: data });
    const out = tmp();
    const r = await runBackup({ outDir: out, db: admin, now: new Date("2026-12-12T15:00:00Z") });
    expect(r.format).toBe("v2");
    expect(readdirSync(out).sort()).toEqual(["backup-2026-12-12.json", "bruto-2026-12-12.json"]);
    const app = JSON.parse(readFileSync(join(out, "backup-2026-12-12.json"), "utf8"));
    expect(app.transactions).toHaveLength(data.transactions.length);
    expect(app.cards).toHaveLength(data.cards.length);
    const raw = JSON.parse(readFileSync(join(out, "bruto-2026-12-12.json"), "utf8"));
    expect(raw.v2.meta.version).toBe(2);
    expect(Object.keys(raw.v2)).toContain("core");
  });

  it("formato antigo: usa o documento antigo", async () => {
    const data = sampleData();
    await setDoc(legacyRef(), clonePersistedData(data));
    const out = tmp();
    const r = await runBackup({ outDir: out, db: admin });
    expect(r.format).toBe("legacy");
    expect(JSON.parse(readFileSync(join(out, readdirSync(out).find((f) => f.startsWith("backup-"))), "utf8")).transactions).toHaveLength(data.transactions.length);
  });

  it("sem nenhum dado: falha e não escreve arquivo nenhum", async () => {
    const out = tmp();
    await expect(runBackup({ outDir: out, db: admin })).rejects.toThrow(/nenhum dado/i);
    expect(readdirSync(out)).toHaveLength(0);
  });

  it("o comando de verdade (vite-node cli.mjs <pasta>) gera os arquivos e só imprime contagens", async () => {
    const data = sampleData();
    await setDoc(legacyRef(), clonePersistedData(data));
    await runMigration({ db: web.db, appId: APP_ID, currentData: data });
    const out = tmp();
    const dir = dirname(fileURLToPath(import.meta.url));
    const stdout = execFileSync("npx", ["vite-node", "cli.mjs", out], { cwd: dir, env: { ...process.env, GCLOUD_PROJECT: PROJECT }, encoding: "utf8", timeout: 60000 });
    expect(stdout).toMatch(/Backup gerado \(v2\)/);
    expect(stdout).toMatch(/Lançamentos \d+/);
    expect(stdout).not.toContain(data.transactions[0].description);
    expect(readdirSync(out).filter((f) => f.startsWith("backup-"))).toHaveLength(1);
  });
});
