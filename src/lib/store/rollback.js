import { doc, setDoc } from "firebase/firestore";
import { createCloudStore } from "./cloudStore";
import { saveSafetyCopy as defaultSaveSafetyCopy } from "../restore";
import { clonePersistedData } from "../localBackup";

/**
 * Volta ao formato antigo: guarda uma cópia de segurança, grava o estado atual no documento antigo
 * (finances/shared_state) e SÓ DEPOIS remove o marcador do formato novo.
 * Qualquer falha antes do último passo deixa o formato novo valendo.
 */
export async function rollbackToLegacy({ db, appId, currentData, deps = {} }) {
  const save = deps.saveSafetyCopy || defaultSaveSafetyCopy;
  const write = deps.setDoc || setDoc;
  const docOf = deps.doc || doc;
  const store = createCloudStore({ db, appId, deps: deps.cloudDeps });

  await save({ db, appId, data: currentData, reason: "volta" });
  // Um aparelho que ficou no formato antigo pode ter gravado no documento antigo depois da migração:
  // guarda esse conteúdo antes de sobrescrevê-lo, para nada se perder em silêncio.
  if (deps.readLegacy) {
    const atual = await deps.readLegacy();
    if (atual) await save({ db, appId, data: atual, reason: "legado-antes-da-volta" });
  }
  await write(docOf(db, "artifacts", appId, "public", "data", "finances", "shared_state"), clonePersistedData(currentData));
  await store.removeMarker();
}
