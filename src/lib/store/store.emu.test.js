// Roda o código de armazenamento no emulador do Firestore (motor de verdade): npm run test:emulator
import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { doc, getDoc, setDoc, getDocs, collection } from "firebase/firestore";
import { openDb, setRules, clearData, OPEN_RULES } from "../../test/emulator";
import { sampleData } from "../../test/fixtures";
import { createCloudStore } from "./cloudStore";
import { runMigration, readLegacyData } from "./migrate";
import { rollbackToLegacy } from "./rollback";
import { fromDocs, toDocs } from "./schema";
import { deleteCardWithPurchases } from "../cards";
import { migrateData } from "../../dataConfig";
import { diffDocs } from "./diff";
import { clonePersistedData } from "../localBackup";
import { writeBackupDoc, readBackupData, deleteBackupDoc, MAX_INLINE_CHARS } from "../backupDocs";
import { runDailyBackup } from "../dailyBackup";

const APP = "fluxo-teste";
let ctx; let db;
const legacyRef = () => doc(db, "artifacts", APP, "public", "data", "finances", "shared_state");

beforeAll(async () => { await setRules(OPEN_RULES); ctx = openDb(); db = ctx.db; });
afterAll(async () => { await ctx.close(); });
beforeEach(async () => { await clearData(); });

function bigData(n = 3000) {
  const d = sampleData();
  const base = d.transactions[0];
  d.transactions = Array.from({ length: n }, (_, i) => ({ ...base, id: "t" + i, date: `2026-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`, description: "Lançamento ção 😀 " + i }));
  return d;
}

describe("armazenamento por item no emulador", () => {
  it("commit em lotes grava mais de 400 documentos e loadAll devolve todos", async () => {
    const store = createCloudStore({ db, appId: APP });
    const next = new Map(Array.from({ length: 450 }, (_, i) => ["x" + i, { items: { ["k" + i]: { n: i } }, fields: {} }]));
    await store.commit(diffDocs(new Map(), next));
    const all = await store.loadAll();
    expect(all.size).toBe(450);
  });

  it("migra os dados de exemplo, confere de volta e deixa o documento antigo intacto", async () => {
    const data = sampleData();
    await setDoc(legacyRef(), clonePersistedData(data));
    const legacyBefore = JSON.stringify((await getDoc(legacyRef())).data());
    const report = await runMigration({ db, appId: APP, currentData: data, deps: { readLegacy: () => readLegacyData({ db, appId: APP }) } });
    expect(report.ok).toBe(true);
    const store = createCloudStore({ db, appId: APP });
    expect((await store.readMarker()).version).toBe(2);
    expect(fromDocs(await store.loadAll()).transactions).toHaveLength(data.transactions.length);
    expect(JSON.stringify((await getDoc(legacyRef())).data())).toBe(legacyBefore);
    const backups = await getDocs(collection(db, "artifacts", APP, "public", "data", "backups"));
    expect(backups.docs.some((d) => d.id.startsWith("antes-migracao"))).toBe(true);
  });

  it("migra um estado grande (700 lançamentos, mais de um lote) e a volta ao formato antigo restaura o documento antigo", async () => {
    const data = bigData(700);
    await setDoc(legacyRef(), clonePersistedData(sampleData()));
    await runMigration({ db, appId: APP, currentData: data });
    const store = createCloudStore({ db, appId: APP });
    expect(fromDocs(await store.loadAll()).transactions).toHaveLength(700);
    await rollbackToLegacy({ db, appId: APP, currentData: data });
    expect(await store.readMarker()).toBeNull();
    expect((await getDoc(legacyRef())).data().transactions).toHaveLength(700);
  });
});

describe("cópias de segurança no emulador (limite real de 1 MiB)", () => {
  it("um documento só com um estado grande é recusado pelo servidor", async () => {
    const enorme = { texto: "x".repeat(1100000) };
    await expect(setDoc(doc(db, "artifacts", APP, "public", "data", "backups", "grande"), enorme)).rejects.toThrow();
  });

  it("a cópia em partes grava, lê de volta idêntica e apaga tudo", async () => {
    const data = bigData(3000);
    expect(JSON.stringify(clonePersistedData(data)).length).toBeGreaterThan(MAX_INLINE_CHARS);
    await writeBackupDoc({ db, appId: APP, id: "2026-12-11", fields: { date: "2026-12-11" }, data });
    const col = collection(db, "artifacts", APP, "public", "data", "backups");
    const ids = (await getDocs(col)).docs.map((d) => d.id);
    expect(ids.filter((i) => i.startsWith("2026-12-11__p")).length).toBeGreaterThan(3);
    const main = (await getDoc(doc(col, "2026-12-11"))).data();
    expect(await readBackupData({ db, appId: APP, id: "2026-12-11", main })).toEqual(clonePersistedData(data));
    await deleteBackupDoc({ db, appId: APP, id: "2026-12-11", main });
    expect((await getDocs(col)).size).toBe(0);
  });

  it("a cópia diária grande é criada uma vez por dia e a limpeza mantém só as últimas", async () => {
    const data = bigData(1500);
    const col = collection(db, "artifacts", APP, "public", "data", "backups");
    for (const day of ["2026-12-01", "2026-12-02", "2026-12-03"]) {
      await runDailyBackup({ db, appId: APP, data, today: day, keep: 2 });
    }
    const mains = (await getDocs(col)).docs.map((d) => d.id).filter((i) => /^\d{4}-\d{2}-\d{2}$/.test(i)).sort();
    expect(mains).toEqual(["2026-12-02", "2026-12-03"]);
    const orphans = (await getDocs(col)).docs.map((d) => d.id).filter((i) => i.startsWith("2026-12-01__p"));
    expect(orphans).toHaveLength(0);
  });
});

describe("pagamentos de fatura no emulador", () => {
  const withPayments = () => migrateData({
    ...sampleData(),
    cards: [
      ...sampleData().cards,
      { id: "c2", profileKey: "p2", name: "Cartão B", brand: "Visa", closingDay: 5, dueDay: 10, color: "#336699", active: true },
    ],
    statementPayments: [
      { id: "sp1", cardId: "c1", month: "2026-12", date: "2026-12-05", amount: 12.34 },
      { id: "sp2", cardId: "c1", month: "2026-12", date: "2026-12-10", amount: 400 },
      { id: "sp3", cardId: "c2", month: "2026-12", date: "2026-12-06", amount: 50 },
    ],
  });

  it("migra do formato antigo para o novo e volta idêntico, com o dinheiro em centavos exatos", async () => {
    const data = withPayments();
    await setDoc(legacyRef(), clonePersistedData(data));
    const report = await runMigration({ db, appId: APP, currentData: data, deps: { readLegacy: () => readLegacyData({ db, appId: APP }) } });
    expect(report.ok).toBe(true);
    const store = createCloudStore({ db, appId: APP });
    const docs = await store.loadAll();
    expect(Object.keys(docs.get("list-statementPayments").items).sort()).toEqual(["sp1", "sp2", "sp3"]);
    expect(docs.get("list-statementPayments").items.sp1.amount).toBe(1234);
    expect(docs.get("list-statementPayments").items.sp2.amount).toBe(40000);
    expect(fromDocs(docs).statementPayments).toEqual(data.statementPayments);
  });

  it("excluir o cartão remove os pagamentos dele também na nuvem e preserva os de outro cartão", async () => {
    const data = withPayments();
    const store = createCloudStore({ db, appId: APP });
    await store.commit(diffDocs(new Map(), toDocs(data)));
    expect(Object.keys((await store.loadAll()).get("list-statementPayments").items).sort()).toEqual(["sp1", "sp2", "sp3"]);
    const after = deleteCardWithPurchases(data, "c1");
    await store.commit(diffDocs(toDocs(data), toDocs(after)));
    const back = fromDocs(await store.loadAll());
    expect(back.statementPayments.map((p) => p.id)).toEqual(["sp3"]);
    expect(back.cards.map((c) => c.id)).toEqual(["c2"]);
  });
});
