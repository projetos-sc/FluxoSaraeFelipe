import React, { useEffect } from "react";
import { INK, SURFACE, BORDER, COUPLE } from "../theme";

const SHOW_MS = 8000;

export default function UndoToast({ offer, onUndo, onDismiss }) {
  useEffect(() => {
    if (!offer) return undefined;
    const t = setTimeout(onDismiss, SHOW_MS);
    return () => clearTimeout(t);
  }, [offer, onDismiss]);

  if (!offer) return null;
  return (
    <div
      role="status"
      className="fixed bottom-24 lg:bottom-8 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 px-4 py-3 rounded-2xl shadow-xl border"
      style={{ backgroundColor: SURFACE, borderColor: BORDER, color: INK }}
    >
      <span className="text-sm font-semibold">{offer.count === 1 ? "Item apagado" : `${offer.count} itens apagados`}</span>
      <button
        onClick={onUndo}
        className="text-sm font-bold cursor-pointer px-3 py-1.5 rounded-xl"
        style={{ color: COUPLE }}
      >
        Desfazer
      </button>
    </div>
  );
}
