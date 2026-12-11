import { doc, collection, setDoc, getDocs } from "firebase/firestore";
import { DATE_ID } from "./backupIds";
import { clonePersistedData, hasMeaningfulUserData } from "./localBackup";

const DEFAULT_DEPS = { doc, collection, setDoc, getDocs };

/**
 * Guarda o estado ATUAL numa cópia de segurança antes de qualquer substituição de dados.
 * O id começa com "antes-", não é uma data: a limpeza automática dos 30 dias nunca a apaga.
 */
export async function saveSafetyCopy({ db, appId, data, reason, now = new Date(), deps = DEFAULT_DEPS }) {
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  const id = `antes-${reason}-${stamp}`;
  const ref = deps.doc(db, "artifacts", appId, "public", "data", "backups", id);
  await deps.setDoc(ref, { kind: "safety", reason, savedAt: now.toISOString(), data: clonePersistedData(data) });
  return id;
}

/** Cópias diárias disponíveis, da mais nova para a mais antiga. */
export async function listDailyBackups({ db, appId, deps = DEFAULT_DEPS }) {
  const snap = await deps.getDocs(deps.collection(db, "artifacts", appId, "public", "data", "backups"));
  return snap.docs
    .filter((d) => DATE_ID.test(d.id))
    .map((d) => {
      const v = d.data() || {};
      const data = v.data || {};
      return {
        date: d.id,
        savedAt: v.savedAt || null,
        transactions: Array.isArray(data.transactions) ? data.transactions.length : 0,
        cards: Array.isArray(data.cards) ? data.cards.length : 0,
        data,
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

/**
 * Substitui os dados pelos restaurados, mas só DEPOIS de guardar o estado atual.
 * Se a cópia de segurança falhar, a restauração não acontece (a promessa rejeita).
 */
export async function restoreWithSafety({ db, appId, currentData, restoredData, reason, apply, now, deps = DEFAULT_DEPS }) {
  if (hasMeaningfulUserData(currentData)) {
    await saveSafetyCopy({ db, appId, data: currentData, reason, now, deps });
  }
  apply(restoredData);
}
