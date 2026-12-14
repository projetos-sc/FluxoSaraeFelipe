import React from "react";
import { INK, MUTED } from "../theme";
import { Btn, Modal } from "./ui";
import { setCardActive, deleteCardWithPurchases } from "../lib/cards";

// Mesmo diálogo e mesmas ações em Cartões e em Ajustes: as duas telas só o renderizam.
export default function CardRemoveDialog({ card, purchaseCount, setData, showToast, onClose }) {
  const archived = card.active === false;
  const deleteLabel = `Excluir de vez (remove ${purchaseCount} ${purchaseCount === 1 ? "compra" : "compras"})`;
  const archive = () => { setData((prev) => setCardActive(prev, card.id, false)); showToast("Cartão arquivado"); onClose(); };
  const reactivate = () => { setData((prev) => setCardActive(prev, card.id, true)); showToast("Cartão reativado"); onClose(); };
  const deleteForever = () => { setData((prev) => deleteCardWithPurchases(prev, card.id)); showToast("Cartão, compras e pagamentos excluídos"); onClose(); };
  return (
    <Modal title={archived ? `Cartão ${card.name} (arquivado)` : `Remover ${card.name}?`} onClose={onClose}>
      <p className="text-sm mb-6 leading-relaxed" style={{ color: INK }}>
        {archived
          ? "O cartão está arquivado: some das novas compras, mas as faturas antigas continuam no histórico."
          : "Arquivar mantém as faturas e compras antigas no histórico e só tira o cartão das novas compras."}
      </p>
      <div className="flex flex-col gap-3">
        {archived
          ? <Btn variant="couple" className="w-full justify-center py-3" onClick={reactivate}>Reativar</Btn>
          : <Btn variant="couple" className="w-full justify-center py-3" onClick={archive}>Arquivar (recomendado)</Btn>}
        <Btn variant="danger" className="w-full justify-center py-3" onClick={deleteForever}>{deleteLabel}</Btn>
        <Btn variant="ghost" className="w-full justify-center py-3" onClick={onClose}>Cancelar</Btn>
      </div>
      <p className="text-xs mt-4" style={{ color: MUTED }}>Excluir de vez não pode ser desfeito.</p>
    </Modal>
  );
}
