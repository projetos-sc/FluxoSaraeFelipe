import { useCallback, useEffect, useRef, useState } from "react";
import { diffItems, applyUndo, createUndoStack } from "./undo";

/**
 * Desfazer para itens apagados. Só olha mudanças feitas por trackedSetData (ações do usuário);
 * remoções vindas de outro aparelho nunca viram oferta. Desativado no formato antigo.
 */
export function useUndo({ data, setData, enabled, limit = 10 }) {
  const stackRef = useRef(createUndoStack(limit));
  // Estado novo produzido por uma ação do usuário -> itens que ela removeu. Idempotente (WeakMap), então
  // atualizadores chamados duas vezes pelo React não duplicam nada, e uma ação que devolve o mesmo
  // estado não deixa marca nenhuma para a próxima mudança (que pode ter vindo de outro aparelho).
  const removalsRef = useRef(new WeakMap());
  const nextId = useRef(0);
  const [offer, setOffer] = useState(null);

  const trackedSetData = useCallback((updater) => {
    setData((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      if (prev && next && next !== prev && typeof next === "object") {
        const { removed } = diffItems(prev, next);
        if (removed.length) removalsRef.current.set(next, removed);
      }
      return next;
    });
  }, [setData]);

  useEffect(() => {
    if (!enabled || !data || typeof data !== "object") return;
    const removed = removalsRef.current.get(data);
    if (!removed) return;
    removalsRef.current.delete(data);
    stackRef.current.push(removed);
    nextId.current += 1;
    setOffer({ id: nextId.current, count: removed.length });
  }, [data, enabled]);

  const undo = useCallback(() => {
    const entry = stackRef.current.pop();
    setOffer(null);
    if (!entry) return;
    setData((prev) => applyUndo(prev, entry));
  }, [setData]);

  const dismiss = useCallback(() => setOffer(null), []);

  return { trackedSetData, offer, undo, dismiss };
}
