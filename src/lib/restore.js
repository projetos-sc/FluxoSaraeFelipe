import { doc, collection, getDoc, setDoc, getDocs } from "firebase/firestore";
import { writeBackupDoc, readBackupData, backupCounts } from "./backupDocs";
import { DATE_ID } from "./backupIds";
import { clonePersistedData, hasMeaningfulUserData } from "./localBackup";

const DEFAULT_DEPS = { doc, collection, getDoc, setDoc, getDocs };

/**
 * Guarda o estado ATUAL numa cópia de segurança antes de qualquer substituição de dados.
 * O id começa com "antes-", não é uma data: a limpeza automática dos 30 dias nunca a apaga.
 */
export async function saveSafetyCopy({ db, appId, data, reason, now = new Date(), deps = DEFAULT_DEPS }) {
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  const id = `antes-${reason}-${stamp}`;
  await writeBackupDoc({ db, appId, id, fields: { kind: "safety", reason, savedAt: now.toISOString() }, data, deps });
  return id;
}

/** Data ("AAAA-MM-DD") da cópia diária mais nova, ou null. Só olha os nomes; não lê os dados. */
export async function latestDailyBackupDate({ db, appId, deps = DEFAULT_DEPS }) {
  const snap = await deps.getDocs(deps.collection(db, "artifacts", appId, "public", "data", "backups"));
  const ids = snap.docs.map((d) => d.id).filter((id) => DATE_ID.test(id)).sort();
  return ids.length ? ids[ids.length - 1] : null;
}

/** Cópias diárias disponíveis, da mais nova para a mais antiga. */
export async function listDailyBackups({ db, appId, deps = DEFAULT_DEPS }) {
  const snap = await deps.getDocs(deps.collection(db, "artifacts", appId, "public", "data", "backups"));
  return snap.docs
    .filter((d) => DATE_ID.test(d.id))
    .map((d) => {
      const v = d.data() || {};
      const inline = v.chunked ? undefined : (v.data || {});
      const counts = v.counts || backupCounts(inline);
      return {
        date: d.id,
        savedAt: v.savedAt || null,
        transactions: counts.transactions,
        cards: counts.cards,
        // Cópia pequena traz os dados direto; em partes eles só são lidos (e conferidos) por load().
        data: inline,
        load: () => readBackupData({ db, appId, id: d.id, main: v, deps }),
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
