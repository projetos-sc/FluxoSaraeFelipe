import { useCallback, useEffect, useRef, useState } from "react";
import { diffItems, applyUndo, createUndoStack } from "./undo";

/**
 * Desfazer para itens apagados. Só olha mudanças feitas por trackedSetData (ações do usuário);
 * remoções vindas de outro aparelho nunca viram oferta. Desativado no formato antigo.
 */
export function useUndo({ data, setData, enabled, limit = 10 }) {
  const stackRef = useRef(createUndoStack(limit));
  const localRef = useRef(false);
  const prevRef = useRef(null);
  const nextId = useRef(0);
  const [offer, setOffer] = useState(null);

  const trackedSetData = useCallback((updater) => {
    localRef.current = true;
    setData(updater);
  }, [setData]);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = data;
    if (!enabled || !data || !prev || !localRef.current) { if (!data) localRef.current = false; return; }
    localRef.current = false;
    const { removed } = diffItems(prev, data);
    if (removed.length) {
      stackRef.current.push(removed);
      nextId.current += 1;
      setOffer({ id: nextId.current, count: removed.length });
    }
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
