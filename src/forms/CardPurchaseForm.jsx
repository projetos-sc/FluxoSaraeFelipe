import React, { useState, useEffect } from "react";
import { inputCls, inputStyle } from "../theme";
import { Btn, Field, Modal } from "../components/ui";
import { getProfileCatalog } from "../dataConfig";
import { defaultPurchaseDate, statementMonthForPurchase } from "../lib/cards";
import { fmtMonthLabel } from "../lib/format";
import { parsePositiveMoney, INVALID_AMOUNT_MESSAGE } from "../lib/money";

export default function CardPurchaseForm({ modal, onClose, data, addItem, updateItem, defaultProfile, showToast, month }) {
  const editing = modal.item;
  const allowedProfiles = defaultProfile ? [defaultProfile] : ["p1", "p2"];
  const availableCards = (data.cards || []).filter((c) => c.active !== false && allowedProfiles.includes(c.profileKey));
  const [cardId, setCardId] = useState(editing?.cardId || modal.cardId || availableCards[0]?.id || "");
  const selectedInitialCard = availableCards.find((c) => c.id === cardId) || (data.cards || []).find((c) => c.id === cardId);
  const selectedProfileKey = selectedInitialCard?.profileKey || defaultProfile || "";
  const [description, setDescription] = useState(editing?.description || "");
  const [totalAmount, setTotalAmount] = useState(editing?.totalAmount ?? "");
  const [installments, setInstallments] = useState(editing?.installments ?? 1);
  const [purchaseDate, setPurchaseDate] = useState(editing?.purchaseDate || defaultPurchaseDate(month));
  const [categoryId, setCategoryId] = useState(editing?.categoryId || "");
  const categories = getProfileCatalog(data, "expenseCategoryCatalog", selectedProfileKey);
  useEffect(() => { if (!categoryId && categories[0]) setCategoryId(categories[0].id); }, [categoryId, categories]);
  const save = () => {
    const card = (data.cards || []).find((c) => c.id === cardId);
    const profileKey = card?.profileKey || selectedProfileKey;
    const category = getProfileCatalog(data, "expenseCategoryCatalog", profileKey, true).find((c) => c.id === categoryId);
    if (!card || !profileKey || !description.trim() || !category) { showToast("Preencha cartão, descrição, categoria e valor"); return; }
    const total = parsePositiveMoney(totalAmount);
    if (total === null) { showToast(INVALID_AMOUNT_MESSAGE); return; }
    const parcelas = Math.floor(Number(installments));
    const installmentCount = Number.isFinite(parcelas) && parcelas >= 1 ? parcelas : 1;
    if (installmentCount > 99) { showToast("Parcelas devem ser de 1 a 99"); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) { showToast("Informe a data da compra"); return; }
    const statementMonth = statementMonthForPurchase(purchaseDate, card.closingDay);
    if (!statementMonth) { showToast("Informe uma data válida"); return; }
    const p = { cardId: card.id, profileKey, description: description.trim(), category: category.name, categoryId: category.id, purchaseDate, totalAmount: total, installments: installmentCount };
    if (editing) updateItem("cardPurchases", editing.id, p); else addItem("cardPurchases", p);
    showToast(`Compra lançada na fatura de ${fmtMonthLabel(statementMonth)}`);
    onClose();
  };
  return (
    <Modal title="Compra no Cartão" onClose={onClose}>
      <Field label="Cartão"><select className={inputCls} style={inputStyle} value={cardId} onChange={(e) => { setCardId(e.target.value); setCategoryId(""); }}>{!availableCards.length && <option value="">Nenhum cartão disponível</option>}{availableCards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      <Field label="Categoria"><select className={inputCls} style={inputStyle} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>{!categories.length && <option value="">Nenhuma categoria</option>}{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      <Field label="Descrição"><input className={inputCls} style={inputStyle} value={description} onChange={(e) => setDescription(e.target.value)} autoFocus /></Field>
      <Field label="Data da compra"><input type="date" className={inputCls} style={inputStyle} value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-4"><Field label="Valor Total (R$)"><input type="number" step="0.01" className={inputCls} style={inputStyle} value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} /></Field><Field label="Parcelas"><input type="number" min="1" className={inputCls} style={inputStyle} value={installments} onChange={(e) => setInstallments(e.target.value)} /></Field></div>
      <Btn variant="couple" className="w-full justify-center mt-2 py-3" onClick={save}>Lançar na Fatura</Btn>
    </Modal>
  );
}
