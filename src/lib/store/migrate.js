import { doc, getDocFromServer } from "firebase/firestore";
import { migrateData } from "../../dataConfig";
import { KINDS, toDocs, fromDocs, SchemaError, docSizeBytes } from "./schema";
import { diffDocs, stable } from "./diff";
import { createCloudStore } from "./cloudStore";
import { toCents, fromCents } from "../money";
import { clonePersistedData } from "../localBackup";
import { saveSafetyCopy as defaultSaveSafetyCopy } from "../restore";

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

const setPath = (obj, path, value) => {
  const keys = path.split(".");
  let o = obj;
  for (let i = 0; i < keys.length - 1; i++) { o = o?.[keys[i]]; if (o == null || typeof o !== "object") return; }
  o[keys[keys.length - 1]] = value;
};

// Item como deve voltar: cópia JSON, com o dinheiro arredondado a centavos.
function normalizedItem(item, spec) {
  const copy = clonePersistedData(item);
  for (const path of spec.money) {
    const v = getPath(copy, path);
    if (typeof v === "number") setPath(copy, path, fromCents(toCents(v)));
  }
  return copy;
}

const keysOf = (data, kind) => (Array.isArray(data?.[kind]) ? data[kind] : []).map((it) => String(it?.[KINDS[kind].key])).sort();

// Diferenças entre o estado original e o reconstruído a partir dos documentos.
function mismatches(legacy, back) {
  const out = [];
  const a = summarize(legacy);
  const b = summarize(back);
  if (stable(a) !== stable(b)) out.push("contagens ou somas diferentes depois da conversão");
  for (const kind of Object.keys(KINDS)) {
    if (stable(keysOf(legacy, kind)) !== stable(keysOf(back, kind))) { out.push(`itens de ${kind} diferentes`); continue; }
    const spec = KINDS[kind];
    const backByKey = new Map((back?.[kind] || []).map((it) => [String(it?.[spec.key]), it]));
    for (const item of legacy?.[kind] || []) {
      const mine = normalizedItem(item, spec);
      if (spec.keepOrder) delete mine._o;
      if (stable(mine) !== stable(backByKey.get(String(item[spec.key])))) { out.push(`conteúdo de um item de ${kind} diferente (${item[spec.key]})`); break; }
    }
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

// Migra o estado atual para o formato novo. Nunca toca no documento antigo (finances/shared_state).
export async function runMigration({ db, appId, currentData, deps = {} }) {
  const store = createCloudStore({ db, appId, deps: deps.cloudDeps });
  const saveSafetyCopy = deps.saveSafetyCopy || defaultSaveSafetyCopy;

  if (await store.readMarker()) throw new Error("Os dados já estão no formato novo.");

  const { docs, report } = planMigration(currentData);
  if (!report.ok) throw new MigrationError("A simulação encontrou problemas; nada foi gravado.", report);

  // Se outro aparelho mexeu no documento antigo desde que esta tela carregou, a migração perderia essa mudança.
  if (deps.readLegacy) {
    const fresh = await deps.readLegacy();
    if (fresh && stable(clonePersistedData(fresh)) !== stable(clonePersistedData(currentData))) {
      throw new MigrationError("Os dados mudaram em outro aparelho. Recarregue o app e simule de novo antes de migrar.", report);
    }
  }

  await saveSafetyCopy({ db, appId, data: currentData, reason: "migracao" });
  // Compara com o que já existe em v2 (de uma tentativa anterior), para remover o que sobrou.
  const existing = await store.loadAll();
  existing.delete("meta");
  await store.commit(diffDocs(existing, docs));

  const reread = await store.loadAll();
  const problems = mismatches(currentData, fromDocs(reread));
  if (problems.length) throw new MigrationError(`A conferência depois de gravar falhou: ${problems.join("; ")}`, { ...report, ok: false, errors: problems.map((reason) => ({ kind: "conferência", reason })) });

  await store.writeMarker({ version: 2, migratedAt: new Date().toISOString(), report });
  return report;
}

// Lê o documento antigo direto do servidor, para conferir se mudou desde que a tela carregou.
export async function readLegacyData({ db, appId }) {
  const snap = await getDocFromServer(doc(db, "artifacts", appId, "public", "data", "finances", "shared_state"));
  return snap.exists() ? migrateData(snap.data()) : null;
}
