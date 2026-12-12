import { toCents, fromCents } from "../money";

// Catálogos são pequenos e o app depende da ordem do array: guardamos a posição em "_o".
const CATALOG = { key: "id", money: [], keepOrder: true };

// Registro das listas guardadas em documentos próprios. O dinheiro vai em centavos inteiros.
export const KINDS = {
  transactions: { key: "id", bucket: "month", dateField: "date", money: ["amount"] },
  cards: { key: "id", money: [] },
  cardPurchases: { key: "id", shards: 8, money: ["totalAmount"] },
  statementPayments: { key: "id", money: ["amount"] },
  investments: { key: "id", money: ["investedAmount", "marketValue"] },
  goals: { key: "id", money: ["targetAmount", "currentAmount"] },
  netWorthHistory: { key: "month", money: ["total", "byProfile.p1", "byProfile.p2", "byProfile.p3"] },
  incomeCategoryCatalog: CATALOG,
  expenseCategoryCatalog: CATALOG,
  financialInstitutions: CATALOG,
  accounts: CATALOG,
  cardBrands: CATALOG,
  investmentCategoryCatalog: CATALOG,
  investmentInstitutions: CATALOG,
  goalCategoryCatalog: CATALOG,
};

// Campos pequenos que vivem juntos no documento "core". Qualquer outro campo do topo também vai para lá.
export const CORE_FIELDS = [
  "profiles", "initialBalances", "settings", "paidStatements", "lastAutoBackup",
  "incomeCategories", "expenseCategories", "banks", "investmentCategories", "goalCategories",
];
const CORE_MONEY_MAPS = ["initialBalances"];

export class SchemaError extends Error {
  constructor(details) {
    super(`Dados não cabem no novo formato: ${details.length} problema(s)`);
    this.name = "SchemaError";
    this.details = details;
  }
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const validDate = (s) => {
  const m = DATE_RE.exec(String(s ?? ""));
  if (!m) return false;
  const mo = Number(m[2]);
  const d = Number(m[3]);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= 31;
};

// Hash fixo do id (FNV-1a): o mesmo item cai sempre no mesmo documento.
function shardOf(key, shards) {
  let h = 2166136261;
  for (const ch of String(key)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return (h >>> 0) % shards;
}

const getPath = (obj, path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
function setPath(obj, path, value) {
  const keys = path.split(".");
  let o = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (o[keys[i]] == null || typeof o[keys[i]] !== "object") return;
    o = o[keys[i]];
  }
  o[keys[keys.length - 1]] = value;
}

const clone = (x) => JSON.parse(JSON.stringify(x));

// Converte um valor em reais para centavos; devolve { cents } ou { error }.
function centsOf(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return { error: "valor não é um número" };
  const raw = value * 100;
  if (Math.abs(raw - Math.round(raw)) > 1e-6) return { error: "mais de 2 casas decimais" };
  return { cents: toCents(value) };
}

function convertMoney(item, paths, errors, kind, key) {
  for (const path of paths) {
    const v = getPath(item, path);
    if (v === undefined || v === null) continue;
    const r = centsOf(v);
    if (r.error) errors.push({ kind, key, reason: `${path}: ${r.error}` });
    else setPath(item, path, r.cents);
  }
}

const keyProblem = (key) => {
  if (key === undefined || key === null || String(key) === "") return "item sem identificador";
  if (/[./]/.test(String(key))) return "identificador com ponto ou barra";
  return null;
};

export function toDocs(data) {
  const docs = new Map();
  const errors = [];

  for (const [kind, spec] of Object.entries(KINDS)) {
    const list = Array.isArray(data?.[kind]) ? data[kind] : [];
    const seen = new Set();
    if (!spec.bucket && !spec.shards) docs.set(`list-${kind}`, { items: {} });
    for (const [index, original] of list.entries()) {
      const key = original?.[spec.key];
      const problem = keyProblem(key);
      if (problem) { errors.push({ kind, reason: problem }); continue; }
      const k = String(key);
      if (seen.has(k)) { errors.push({ kind, key: k, reason: "identificador repetido" }); continue; }
      seen.add(k);
      let docId = spec.shards ? `list-${kind}-${shardOf(k, spec.shards)}` : `list-${kind}`;
      if (spec.shards && !docs.has(docId)) docs.set(docId, { items: {} });
      if (spec.bucket) {
        const date = original[spec.dateField];
        if (!validDate(date)) { errors.push({ kind, key: k, reason: `data inválida (${spec.dateField})` }); continue; }
        docId = `tx-${String(date).slice(0, 7)}`;
        if (!docs.has(docId)) docs.set(docId, { items: {} });
      }
      const item = clone(original);
      convertMoney(item, spec.money, errors, kind, k);
      if (spec.keepOrder) item._o = index;
      docs.get(docId).items[k] = item;
    }
  }

  const fields = {};
  for (const [name, value] of Object.entries(data || {})) {
    if (KINDS[name] || value === undefined) continue;
    const v = clone(value);
    if (CORE_MONEY_MAPS.includes(name) && v && typeof v === "object") {
      for (const p of Object.keys(v)) {
        const r = centsOf(v[p]);
        if (r.error) errors.push({ kind: "core", key: `${name}.${p}`, reason: r.error });
        else v[p] = r.cents;
      }
    }
    fields[name] = v;
  }
  docs.set("core", { fields });

  if (errors.length) throw new SchemaError(errors);
  return docs;
}

function itemsOf(doc, spec) {
  const out = Object.values(doc?.items || {}).map((it) => {
    const item = clone(it);
    for (const path of spec.money) {
      const v = getPath(item, path);
      if (typeof v === "number") setPath(item, path, fromCents(v));
    }
    return item;
  });
  return out;
}

const byKey = (spec) => (a, b) => String(a[spec.key]).localeCompare(String(b[spec.key]));

export function fromDocs(docs) {
  const data = {};
  const core = docs.get("core")?.fields || {};
  for (const [name, value] of Object.entries(core)) {
    const v = clone(value);
    if (CORE_MONEY_MAPS.includes(name) && v && typeof v === "object") {
      for (const p of Object.keys(v)) v[p] = fromCents(v[p]);
    }
    data[name] = v;
  }

  for (const [kind, spec] of Object.entries(KINDS)) {
    let list;
    if (spec.bucket) {
      const ids = [...docs.keys()].filter((id) => id.startsWith("tx-")).sort();
      // Se o mesmo lançamento aparecer em dois meses (troca de mês interrompida ou feita em outro aparelho), vale o bloco mais novo.
      const byId = new Map();
      for (const id of ids) for (const it of itemsOf(docs.get(id), spec)) byId.set(String(it[spec.key]), it);
      list = [...byId.values()];
      list.sort((a, b) => String(a[spec.dateField]).localeCompare(String(b[spec.dateField])) || byKey(spec)(a, b));
    } else {
      const ids = [...docs.keys()].filter((id) => id === `list-${kind}` || id.startsWith(`list-${kind}-`)).sort();
      list = ids.flatMap((id) => itemsOf(docs.get(id), spec));
      if (spec.keepOrder) {
        list.sort((a, b) => (a._o ?? Infinity) - (b._o ?? Infinity) || byKey(spec)(a, b));
        list.forEach((it) => { delete it._o; });
      } else {
        list.sort(byKey(spec));
      }
    }
    data[kind] = list;
  }
  return data;
}

export const docSizeBytes = (content) => new TextEncoder().encode(JSON.stringify(content)).length;
