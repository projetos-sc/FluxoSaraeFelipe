import { doc, setDoc } from "firebase/firestore";
import { KINDS, toDocs, fromDocs, SchemaError, docSizeBytes } from "./schema";
import { diffDocs, stable } from "./diff";
import { createCloudStore } from "./cloudStore";
import { toCents } from "../money";
import { clonePersistedData } from "../localBackup";

const MAX_DOC_BYTES = 900 * 1024; // folga sobre o limite de 1 MB do Firestore

export class MigrationError extends Error {
  constructor(message, report) {
    super(message);
    this.name = "MigrationError";
    this.report = report;
  }
}

const getPath = (obj, path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);

// Contagens e somas (em centavos) de um estado do app, para comparar antes e depois.
function summarize(data) {
  const counts = {};
  const sumsCents = {};
  for (const [kind, spec] of Object.entries(KINDS)) {
    const list = Array.isArray(data?.[kind]) ? data[kind] : [];
    counts[kind] = list.length;
    for (const path of spec.money) {
      let total = 0;
      for (const item of list) {
        const v = getPath(item, path);
        if (typeof v === "number") total += toCents(v);
      }
      if (total !== 0 || list.length) sumsCents[`${kind}.${path}`] = total;
    }
  }
  for (const [p, v] of Object.entries(data?.initialBalances || {})) sumsCents[`initialBalances.${p}`] = toCents(v);
  return { counts, sumsCents };
}

const keysOf = (data, kind) => (Array.isArray(data?.[kind]) ? data[kind] : []).map((it) => String(it?.[KINDS[kind].key])).sort();

// Diferenças entre o estado original e o reconstruído a partir dos documentos.
function mismatches(legacy, back) {
  const out = [];
  const a = summarize(legacy);
  const b = summarize(back);
  if (stable(a) !== stable(b)) out.push("contagens ou somas diferentes depois da conversão");
  for (const kind of Object.keys(KINDS)) {
    if (stable(keysOf(legacy, kind)) !== stable(keysOf(back, kind))) out.push(`itens de ${kind} diferentes`);
  }
  for (const [name, value] of Object.entries(legacy || {})) {
    if (KINDS[name] || value === undefined) continue;
    if (stable(value) !== stable(back[name])) out.push(`campo ${name} diferente`);
  }
  return out;
}

// Simulação pura: não escreve nada. report.ok só é true se tudo confere.
export function planMigration(legacyData) {
  let docs;
  try {
    docs = toDocs(legacyData);
  } catch (e) {
    if (!(e instanceof SchemaError)) throw e;
    return { docs: new Map(), report: { ok: false, counts: summarize(legacyData).counts, sumsCents: {}, docCount: 0, maxDocBytes: 0, errors: e.details } };
  }
  const errors = [];
  const sizes = [...docs.values()].map(docSizeBytes);
  const maxDocBytes = Math.max(0, ...sizes);
  if (maxDocBytes > MAX_DOC_BYTES) errors.push({ kind: "core", reason: "algum documento passaria de 900 KB" });
  for (const m of mismatches(legacyData, fromDocs(docs))) errors.push({ kind: "conferência", reason: m });
  const { counts, sumsCents } = summarize(legacyData);
  return { docs, report: { ok: errors.length === 0, counts, sumsCents, docCount: docs.size, maxDocBytes, errors } };
}

async function defaultSafetyCopy({ db, appId, data, reason, now = new Date() }) {
  const id = `antes-${reason}-${now.toISOString().replace(/[:.]/g, "-")}`;
  await setDoc(doc(db, "artifacts", appId, "public", "data", "backups", id), {
    kind: "safety", reason, savedAt: now.toISOString(), data: clonePersistedData(data),
  });
  return id;
}

// Migra o estado atual para o formato novo. Nunca toca no documento antigo (finances/shared_state).
export async function runMigration({ db, appId, currentData, deps = {} }) {
  const store = createCloudStore({ db, appId, deps: deps.cloudDeps });
  const saveSafetyCopy = deps.saveSafetyCopy || defaultSafetyCopy;

  if (await store.readMarker()) throw new Error("Os dados já estão no formato novo.");

  const { docs, report } = planMigration(currentData);
  if (!report.ok) throw new MigrationError("A simulação encontrou problemas; nada foi gravado.", report);

  await saveSafetyCopy({ db, appId, data: currentData, reason: "migracao" });
  await store.commit(diffDocs(new Map(), docs));

  const reread = await store.loadAll();
  const problems = mismatches(currentData, fromDocs(reread));
  if (problems.length) throw new MigrationError(`A conferência depois de gravar falhou: ${problems.join("; ")}`, { ...report, ok: false, errors: problems.map((reason) => ({ kind: "conferência", reason })) });

  await store.writeMarker({ version: 2, migratedAt: new Date().toISOString(), report });
  return report;
}
