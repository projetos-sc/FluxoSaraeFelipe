// Firestore falso em memória, só para testes. Cobre o que cloudStore usa.
const DELETE = { __delete: true };

export function createFakeFirestore() {
  const docs = new Map(); // docId -> conteúdo
  const listeners = new Set();
  const stats = { commits: 0, ops: 0 };
  const fake = { db: { fake: true }, docs, stats, offline: false, fromCache: false, deps: null };

  const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const idOf = (path) => path[path.length - 1];

  class FieldPath { constructor(...segments) { this.segments = segments; } }

  function applyField(content, segments, value) {
    let o = content;
    for (let i = 0; i < segments.length - 1; i++) {
      if (o[segments[i]] == null || typeof o[segments[i]] !== "object") o[segments[i]] = {};
      o = o[segments[i]];
    }
    const last = segments[segments.length - 1];
    if (value === DELETE) delete o[last];
    else o[last] = clone(value);
  }
  const readField = (data, segments) => segments.reduce((o, k) => (o == null ? undefined : o[k]), data);

  function emit(changedIds, hasPendingWrites) {
    for (const l of listeners) l.deliver(changedIds, hasPendingWrites);
  }

  const snapshotOf = (changes, hasPendingWrites) => ({
    metadata: { fromCache: fake.fromCache, hasPendingWrites },
    docChanges: () => changes.map(([type, id]) => ({ type, doc: { id, data: () => clone(docs.get(id)) } })),
  });

  fake.deps = {
    FieldPath,
    deleteField: () => DELETE,
    collection: (_db, ...path) => ({ type: "col", path }),
    doc: (_db, ...path) => ({ type: "doc", path, id: idOf(path) }),
    deleteDoc: async (ref) => {
      if (fake.offline) throw Object.assign(new Error("offline"), { code: "unavailable" });
      docs.delete(ref.id);
    },
    getDocFromServer: async (ref) => {
      if (fake.offline) throw Object.assign(new Error("offline"), { code: "unavailable" });
      const c = docs.get(ref.id);
      return { exists: () => c !== undefined, data: () => clone(c) };
    },
    getDocsFromServer: async () => {
      if (fake.offline) throw Object.assign(new Error("offline"), { code: "unavailable" });
      return { docs: [...docs.entries()].map(([id, c]) => ({ id, data: () => clone(c) })) };
    },
    writeBatch: () => {
      const pending = [];
      return {
        set(ref, data, opts) { pending.push({ ref, data, opts }); },
        async commit() {
          if (fake.offline) throw Object.assign(new Error("offline"), { code: "unavailable" });
          const changes = new Map();
          for (const { ref, data, opts } of pending) {
            const existed = docs.has(ref.id);
            const content = existed ? docs.get(ref.id) : {};
            for (const fp of opts.mergeFields) {
              applyField(content, fp.segments, readField(data, fp.segments));
            }
            docs.set(ref.id, content);
            if (!changes.has(ref.id)) changes.set(ref.id, existed ? "modified" : "added");
          }
          stats.commits += 1;
          stats.ops += pending.length;
          emit(changes, true);
        },
      };
    },
    onSnapshot: (_col, next, error) => {
      const l = {
        error,
        deliver: (changes, pending) => next(snapshotOf([...changes.entries()].map(([id, type]) => [type, id]), pending)),
      };
      listeners.add(l);
      next(snapshotOf([...docs.keys()].map((id) => ["added", id]), false));
      return () => listeners.delete(l);
    },
  };

  // Simula um erro entregue a quem escuta (ex.: permission-denied).
  fake.emitError = (err) => { for (const l of listeners) l.error?.(err); };

  // Simula outro aparelho gravando um campo (sem "gravação pendente" para quem escuta).
  fake.remoteSet = (docId, segments, value) => {
    const existed = docs.has(docId);
    const content = existed ? docs.get(docId) : {};
    applyField(content, segments, value === undefined ? DELETE : value);
    docs.set(docId, content);
    for (const l of listeners) l.deliver(new Map([[docId, existed ? "modified" : "added"]]), false);
  };
  // Simula outro aparelho apagando um documento inteiro (ex.: o marcador "meta" na volta ao formato antigo).
  fake.remoteDeleteDoc = (docId) => {
    if (!docs.has(docId)) return;
    docs.delete(docId);
    for (const l of listeners) l.deliver(new Map([[docId, "removed"]]), false);
  };
  fake.seed = (docId, content) => { docs.set(docId, clone(content)); };
  return fake;
}
