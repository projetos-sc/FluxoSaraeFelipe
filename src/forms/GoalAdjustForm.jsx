import React, { useState } from "react";
import { inputCls, inputStyle } from "../theme";
import { Btn, Field, Modal } from "../components/ui";
import { parsePositiveMoney, INVALID_AMOUNT_MESSAGE } from "../lib/money";

export default function GoalAdjustForm({ modal, onClose, updateItem, showToast }) {
  const [val, setVal] = useState(""); const goal = modal.item; const dir = modal.direction;
  const save = () => { const num = parsePositiveMoney(val); if (num === null) { showToast(INVALID_AMOUNT_MESSAGE); return; } updateItem("goals", goal.id, { currentAmount: Math.max(0, goal.currentAmount + (dir === "add" ? num : -num)) }); showToast("Atualizado"); onClose(); };
  return (
    <Modal title={dir === "add" ? `Guardar em ${goal.name}` : `Retirar de ${goal.name}`} onClose={onClose}>
      <Field label="Valor (R$)"><input type="number" step="0.01" className={inputCls} style={inputStyle} value={val} onChange={(e) => setVal(e.target.value)} autoFocus /></Field>
      <Btn variant="couple" className="w-full justify-center mt-2 py-3" onClick={save}>Confirmar Movimentação</Btn>
    </Modal>
  );
}
