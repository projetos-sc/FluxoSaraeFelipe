import { doc, getDoc, setDoc, deleteDoc } from "firebase/firestore";
import { clonePersistedData } from "./localBackup";

// Um documento do Firestore aceita no máximo 1 MiB. Cópias pequenas ficam num documento só (campo "data");
// acima disto o JSON vira texto repartido em documentos "<id>__p<i>", e o principal só aponta para eles.
// 200 mil caracteres cabem com folga mesmo se todos tiverem 4 bytes em UTF-8 (emoji).
export const MAX_INLINE_CHARS = 200000;
export const CHUNK_CHARS = 200000;

const DEFAULT_DEPS = { doc, getDoc, setDoc, deleteDoc };
const refOf = (deps, db, appId, id) => deps.doc(db, "artifacts", appId, "public", "data", "backups", id);
const partId = (id, i) => `${id}__p${i}`;

export function backupCounts(data) {
  return {
    transactions: Array.isArray(data?.transactions) ? data.transactions.length : 0,
    cards: Array.isArray(data?.cards) ? data.cards.length : 0,
  };
}

// Corta o texto sem separar um par de caracteres (emoji): uma metade solta viraria lixo ao gravar em UTF-8.
function splitText(text) {
  const parts = [];
  let i = 0;
  while (i < text.length) {
    let end = Math.min(i + CHUNK_CHARS, text.length);
    if (end < text.length) {
      const c = text.charCodeAt(end - 1);
      if (c >= 0xd800 && c <= 0xdbff) end -= 1;
    }
    parts.push(text.slice(i, end));
    i = end;
  }
  return parts;
}

/** Grava a cópia. As partes vão ANTES do principal: um principal nunca aponta para partes que faltam. */
export async function writeBackupDoc({ db, appId, id, fields, data, deps = DEFAULT_DEPS }) {
  const clean = clonePersistedData(data);
  const text = JSON.stringify(clean);
  const counts = backupCounts(clean);
  if (text.length <= MAX_INLINE_CHARS) {
    await deps.setDoc(refOf(deps, db, appId, id), { ...fields, counts, data: clean });
    return;
  }
  const parts = splitText(text);
  for (let i = 0; i < parts.length; i += 1) {
    await deps.setDoc(refOf(deps, db, appId, partId(id, i)), { index: i, text: parts[i] });
  }
  await deps.setDoc(refOf(deps, db, appId, id), { ...fields, counts, chunked: true, parts: parts.length });
}

/** Lê os dados de uma cópia já carregada (`main` é o conteúdo do documento principal). */
export async function readBackupData({ db, appId, id, main, deps = DEFAULT_DEPS }) {
  if (!main?.chunked) return main?.data || {};
  const pieces = [];
  for (let i = 0; i < main.parts; i += 1) {
    const snap = await deps.getDoc(refOf(deps, db, appId, partId(id, i)));
    if (!snap.exists()) throw new Error(`Cópia incompleta: falta a parte ${i + 1} de ${main.parts}.`);
    pieces.push(snap.data().text);
  }
  try {
    return JSON.parse(pieces.join(""));
  } catch (e) {
    throw new Error("Cópia corrompida: não foi possível reconstruir os dados.");
  }
}

/** Apaga a cópia: partes primeiro, principal por último. */
export async function deleteBackupDoc({ db, appId, id, main, deps = DEFAULT_DEPS }) {
  if (main?.chunked) {
    for (let i = 0; i < main.parts; i += 1) await deps.deleteDoc(refOf(deps, db, appId, partId(id, i)));
  }
  await deps.deleteDoc(refOf(deps, db, appId, id));
}
