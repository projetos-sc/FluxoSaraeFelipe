import { doc, collection, getDoc, setDoc, getDocs, deleteDoc } from "firebase/firestore";
import { hasMeaningfulUserData } from "./localBackup";
import { writeBackupDoc, deleteBackupDoc } from "./backupDocs";
import { DATE_ID } from "./backupIds";

export const BACKUP_KEEP = 30;
export { DATE_ID };
const DEFAULT_DEPS = { doc, collection, getDoc, setDoc, getDocs, deleteDoc };

/**
 * Cópia diária dos dados, uma por dia (documento "backups/AAAA-MM-DD"), mantendo as últimas 30.
 * Guarda o estado do COMEÇO do dia (primeira abertura) e nunca sobrescreve a cópia do dia.
 * Dados vazios nunca viram backup. Quem chama deve tratar erros (é "melhor esforço").
 */
export async function runDailyBackup({ db, appId, data, today, deps = DEFAULT_DEPS, keep = BACKUP_KEEP }) {
  if (!hasMeaningfulUserData(data)) return { status: "skipped-empty" };

  const ref = deps.doc(db, "artifacts", appId, "public", "data", "backups", today);
  const existing = await deps.getDoc(ref);
  if (existing.exists()) return { status: "already" };

  await writeBackupDoc({ db, appId, id: today, fields: { date: today, savedAt: new Date().toISOString() }, data, deps });

  let deleted = 0;
  try {
    const col = deps.collection(db, "artifacts", appId, "public", "data", "backups");
    const snap = await deps.getDocs(col);
    const byId = new Map(snap.docs.map((d) => [d.id, d]));
    const ids = [...byId.keys()].filter((id) => DATE_ID.test(id)).sort();
    const excess = ids.slice(0, Math.max(0, ids.length - keep));
    for (const id of excess) {
      try {
        const d = byId.get(id);
        const main = typeof d?.data === "function" ? d.data() : undefined;
        await deleteBackupDoc({ db, appId, id, main, deps });
        deleted += 1;
      } catch (e) { /* uma cópia antiga que não saiu fica para a próxima */ }
    }
  } catch (e) { /* falha ao listar: não apaga nada */ }

  return { status: "saved", deleted };
}
