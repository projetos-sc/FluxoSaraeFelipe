import {
  doc, collection, getDocFromServer, getDocsFromServer, onSnapshot, writeBatch, FieldPath, deleteField, deleteDoc,
} from "firebase/firestore";

const BATCH_SIZE = 400;

export function createCloudStore({ db, appId, deps = {} }) {
  const d = { doc, collection, getDocFromServer, getDocsFromServer, onSnapshot, writeBatch, FieldPath, deleteField, deleteDoc, ...deps };
  const base = ["artifacts", appId, "public", "data", "v2"];
  const colRef = () => d.collection(db, ...base);
  const docRef = (id) => d.doc(db, ...base, id);

  return {
    // Lê o marcador direto do servidor; erro de rede propaga (nunca vira "não existe").
    async readMarker() {
      const snap = await d.getDocFromServer(docRef("meta"));
      return snap.exists() ? snap.data() : null;
    },

    async loadAll() {
      const snap = await d.getDocsFromServer(colRef());
      return new Map(snap.docs.map((s) => [s.id, s.data()]));
    },

    subscribe({ onChanges, onError }) {
      return d.onSnapshot(
        colRef(),
        (snap) => {
          const changes = snap.docChanges().map((c) => ({
            docId: c.doc.id,
            content: c.doc.data(),
            removed: c.type === "removed",
          }));
          onChanges(changes, {
            fromCache: !!snap.metadata?.fromCache,
            hasPendingWrites: !!snap.metadata?.hasPendingWrites,
          });
        },
        (err) => onError?.(err),
      );
    },

    // Grava (ou completa) o marcador "meta"; é sempre o ÚLTIMO passo de uma migração.
    async writeMarker(content) {
      const batch = d.writeBatch(db);
      batch.set(docRef("meta"), content, { mergeFields: Object.keys(content).map((k) => new d.FieldPath(k)) });
      await batch.commit();
    },

    // Remove o marcador: é o ÚLTIMO passo de "voltar ao formato antigo".
    async removeMarker() {
      await d.deleteDoc(docRef("meta"));
    },

    // Cada operação grava um único campo (mergeFields), então itens diferentes nunca se sobrescrevem.
    async commit(ops) {
      for (let i = 0; i < ops.length; i += BATCH_SIZE) {
        const batch = d.writeBatch(db);
        for (const op of ops.slice(i, i + BATCH_SIZE)) {
          const [section, key] = op.path;
          const value = op.remove ? d.deleteField() : op.value;
          batch.set(docRef(op.docId), { [section]: { [key]: value } }, { mergeFields: [new d.FieldPath(section, key)] });
        }
        await batch.commit();
      }
    },
  };
}
