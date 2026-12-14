import React, { useState } from "react";
import { inputCls, inputStyle } from "../theme";
import { Btn, Field, Modal } from "../components/ui";
import { statementSummary, validateStatementPayment } from "../lib/cards";
import { todayStr } from "../lib/dates";
import { fmtCurrency, fmtMonthLabel } from "../lib/format";
import { fromCents } from "../lib/money";

export default function StatementPaymentForm({ modal, onClose, data, addItem, updateItem, showToast }) {
  const editing = modal.item;
  const { cardId, month } = modal;
  const card = (data.cards || []).find((c) => c.id === cardId);
  const summary = statementSummary(data, cardId, month);
  const [amount, setAmount] = useState(editing ? editing.amount : modal.blank ? "" : fromCents(summary.remainingCents));
  const [date, setDate] = useState(editing?.date || todayStr());
  const [error, setError] = useState("");
  const save = () => {
    const result = validateStatementPayment(data, { cardId, month, date, amount, ignoreId: editing?.id });
    if (!result.ok) { setError(result.error); return; }
    const payment = { cardId, month, date, amount: result.amount };
    if (editing) updateItem("statementPayments", editing.id, payment); else addItem("statementPayments", payment);
    showToast(editing ? "Pagamento atualizado" : "Pagamento registrado");
    onClose();
  };
  return (
    <Modal title="Pagamento de Fatura" onClose={onClose}>
      <p className="text-sm mb-4">{card?.name || "Cartão"} • fatura de {fmtMonthLabel(month)} • falta {fmtCurrency(fromCents(summary.remainingCents))}</p>
      <Field label="Valor (R$)"><input type="number" step="0.01" min="0" className={inputCls} style={inputStyle} value={amount} onChange={(e) => { setAmount(e.target.value); setError(""); }} autoFocus /></Field>
      <Field label="Data do pagamento"><input type="date" className={inputCls} style={inputStyle} value={date} onChange={(e) => { setDate(e.target.value); setError(""); }} /></Field>
      {error && <p role="alert" className="text-sm mb-3 font-semibold" style={{ color: "var(--c-expense, #9C3A27)" }}>{error}</p>}
      <Btn variant="couple" className="w-full justify-center mt-2 py-3" onClick={save}>{editing ? "Salvar" : "Registrar pagamento"}</Btn>
    </Modal>
  );
}
