import React, { useState } from "react";
import { inputCls, inputStyle } from "../theme";
import { Btn, Field, Modal } from "../components/ui";
import { statementSummary, validateStatementPayment } from "../lib/cards";
import { todayStr } from "../lib/dates";
import { fmtCurrency, fmtMonthLabel } from "../lib/format";
import { fromCents } from "../lib/money";

// Registra (ou edita) um pagamento de fatura: valor e data. O padrão é pagar o que falta, hoje.
export default function StatementPaymentForm({ modal, onClose, data, addItem, updateItem, showToast }) {
  const editing = modal.item;
  const { cardId, month } = modal;
  const card = (data.cards || []).find((c) => c.id === cardId);
  const others = { ...data, statementPayments: (data.statementPayments || []).filter((p) => p.id !== editing?.id) };
  const remaining = fromCents(statementSummary(others, cardId, month).remainingCents);
  const [amount, setAmount] = useState(editing ? editing.amount : modal.blank ? "" : remaining > 0 ? remaining : "");
  const [date, setDate] = useState(editing?.date || todayStr());
  const save = () => {
    const result = validateStatementPayment(data, { cardId, month, date, amount, ignoreId: editing?.id });
    if (!result.ok) { showToast(result.error); return; }
    if (editing) updateItem("statementPayments", editing.id, { date, amount: result.amount });
    else addItem("statementPayments", { cardId, month, date, amount: result.amount });
    showToast(editing ? "Pagamento atualizado" : "Pagamento registrado");
    onClose();
  };
  return (
    <Modal title={editing ? "Editar pagamento" : "Pagar fatura"} onClose={onClose}>
      <p className="text-sm font-semibold mb-4">{card?.name || "Cartão"} · fatura de {fmtMonthLabel(month)} · falta {fmtCurrency(remaining)}</p>
      <Field label="Valor (R$)"><input type="number" step="0.01" min="0" className={inputCls} style={inputStyle} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field>
      <Field label="Data do pagamento"><input type="date" className={inputCls} style={inputStyle} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Btn variant="couple" className="w-full justify-center mt-2 py-3" onClick={save}>{editing ? "Salvar" : "Registrar pagamento"}</Btn>
    </Modal>
  );
}
