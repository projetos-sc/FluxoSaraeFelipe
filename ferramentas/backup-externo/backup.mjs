// Backup externo: lê o Firestore (SOMENTE LEITURA), remonta os dados como o app exporta e grava dois arquivos.
// Uso (no repositório privado de backups): vite-node cli.mjs <pasta-de-saída>
// Variável: FIREBASE_SERVICE_ACCOUNT = JSON da conta de serviço com papel só de leitura.
// Nunca imprime dados financeiros nos logs: só contagens.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fromDocs } from "../../src/lib/store/schema";
import { migrateData } from "../../src/dataConfig";
import { hasMeaningfulUserData } from "../../src/lib/localBackup";

export const APP_ID = process.env.APP_ID || "fluxo-casal-producao";
const DOC_ID = /^(core|list-[A-Za-z]+(-\d+)?|tx-\d{4}-\d{2})$/; // os mesmos ids que o app aceita

/** Data de hoje em Brasília (AAAA-MM-DD). */
export function brasiliaDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export const backupFileNames = (date) => ({ app: `backup-${date}.json`, raw: `bruto-${date}.json` });

/**
 * Monta o backup. `legacy` é o documento antigo (objeto ou null) e `v2` os documentos do formato novo (Map id -> conteúdo).
 * Se o marcador `meta` existe, vale o formato novo; senão, o antigo. Recusa dados vazios.
 */
export function buildBackup({ legacy, v2 }) {
  const docs = v2 instanceof Map ? v2 : new Map(Object.entries(v2 || {}));
  let data; let format;
  if (docs.has("meta")) {
    const known = new Map([...docs].filter(([id]) => DOC_ID.test(id)));
    data = migrateData(fromDocs(known));
    format = "v2";
  } else if (legacy) {
    data = migrateData(legacy);
    format = "legacy";
  } else {
    throw new Error("Nenhum dado encontrado no Firestore (nem formato novo, nem antigo).");
  }
  if (!hasMeaningfulUserData(data)) throw new Error("Os dados lidos estão vazios; nenhum backup foi gerado.");
  const counts = {
    transactions: data.transactions?.length || 0,
    cards: data.cards?.length || 0,
    cardPurchases: data.cardPurchases?.length || 0,
    investments: data.investments?.length || 0,
  };
  return { format, data, counts, raw: { legacy: legacy || null, v2: Object.fromEntries(docs) } };
}

/** Lê do Firestore (SDK de administrador) os documentos do app. */
export async function readFromFirestore(db, appId = APP_ID) {
  const base = `artifacts/${appId}/public/data`;
  const legacySnap = await db.doc(`${base}/finances/shared_state`).get();
  const v2Snap = await db.collection(`${base}/v2`).get();
  return { legacy: legacySnap.exists ? legacySnap.data() : null, v2: new Map(v2Snap.docs.map((d) => [d.id, d.data()])) };
}

export async function openAdminDb() {
  // Os nomes ficam em variáveis para o Vite não tentar resolver o pacote nos testes do app (ele só existe nesta pasta).
  const appMod = "firebase-admin/app";
  const fsMod = "firebase-admin/firestore";
  const { initializeApp, cert, applicationDefault } = await import(/* @vite-ignore */ appMod);
  const { getFirestore } = await import(/* @vite-ignore */ fsMod);
  const emulator = !!process.env.FIRESTORE_EMULATOR_HOST;
  let credential;
  if (!emulator) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error("Falta a variável FIREBASE_SERVICE_ACCOUNT (segredo do repositório).");
    credential = cert(JSON.parse(raw));
  } else credential = applicationDefault;
  const app = initializeApp(emulator ? { projectId: process.env.GCLOUD_PROJECT || "demo-fluxo" } : { credential });
  return getFirestore(app);
}

export async function runBackup({ outDir, db, now = new Date() }) {
  const source = await readFromFirestore(db);
  const result = buildBackup(source);
  const names = backupFileNames(brasiliaDate(now));
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, names.app), JSON.stringify(result.data, null, 2));
  writeFileSync(join(outDir, names.raw), JSON.stringify(result.raw));
  return { names, counts: result.counts, format: result.format };
}
