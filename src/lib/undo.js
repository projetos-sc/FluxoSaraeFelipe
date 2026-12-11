import { KINDS } from "./store/schema";

// Itens que existiam em prev e sumiram em next, por lista.
export function diffItems(prev, next) {
  const removed = [];
  for (const [kind, spec] of Object.entries(KINDS)) {
    const nowKeys = new Set((next?.[kind] || []).map((it) => String(it?.[spec.key])));
    for (const item of prev?.[kind] || []) {
      const key = String(item?.[spec.key]);
      if (!nowKeys.has(key)) removed.push({ kind, key, item });
    }
  }
  return { removed };
}

// Devolve só os itens apagados, sem tocar no resto e sem duplicar os que já voltaram.
export function applyUndo(data, removed) {
  const out = { ...data };
  for (const { kind, key, item } of removed) {
    const spec = KINDS[kind];
    const list = out[kind] || [];
    if (list.some((it) => String(it?.[spec.key]) === key)) continue;
    out[kind] = [...list, item];
  }
  return out;
}

export function createUndoStack(limit = 10) {
  const stack = [];
  return {
    push(entry) {
      stack.push(entry);
      if (stack.length > limit) stack.shift();
    },
    pop: () => stack.pop(),
    get size() { return stack.length; },
  };
}
