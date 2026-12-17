import React, { useState } from "react";
import { Check, CreditCard, Plus, Trash2, Pencil } from "lucide-react";
import { BORDER, CARD_BLUE, COUPLE, EXPENSE, INCOME, MUTED, profileColor } from "../theme";
import { Money, SectionTitle, Card, Btn, ConfirmDialog, EmptyState, Dot } from "../components/ui";
import CardRemoveDialog from "../components/CardRemoveDialog";
import StatementProgress from "../components/StatementProgress";
import { fmtCurrency, fmtDate, fmtMonthLabel } from "../lib/format";
import { installmentsForCardMonth, setCardActive, statementDueDate, statementSummary } from "../lib/cards";
import { fromCents } from "../lib/money";

const cycleLabel = (c) => {
  const closing = Number(c.closingDay) || 1;
  return `Fecha dia ${closing}${closing === 1 ? " — confira o dia de fechamento" : ""} · vence dia ${c.dueDay}`;
};

export default function CardsTab({ data, month, profileFilter, profileName, setModal, removeItem, paidStatements, togglePaidStatement, showToast, setData }) {
  const [removeCardId, setRemoveCardId] = useState(null); const [showArchived, setShowArchived] = useState(false); const [confirmDeletePurchaseId, setConfirmDeletePurchaseId] = useState(null); const [confirmDeletePaymentId, setConfirmDeletePaymentId] = useState(null);
  const summaryData = paidStatements ? { ...data, paidStatements } : data;
  const scoped = (data.cards || []).filter((c) => profileFilter === "all" ? (c.profileKey === "p1" || c.profileKey === "p2") : c.profileKey === profileFilter);
  const cards = scoped.filter((c) => c.active !== false); const archivedCards = scoped.filter((c) => c.active === false);
  const removeCard = scoped.find((c) => c.id === removeCardId);
  return (
    <div>
      <div className="flex items-center justify-between mb-5"><SectionTitle subtitle={`${cards.length} cartões`}>Cartões</SectionTitle><Btn variant="couple" onClick={() => setModal({ type: "card" })}><Plus size={16} /> Novo</Btn></div>
      {scoped.length === 0 ? <Card className="p-8"><EmptyState icon={CreditCard} title="Nenhum cartão" /></Card> : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {cards.map((c) => {
            const rows = installmentsForCardMonth(data.cardPurchases, c, month);
            const total = rows.reduce((s, r) => s + r.amount, 0); const paid = !!(paidStatements || {})[`${c.id}-${month}`];
            const summary = statementSummary(summaryData, c.id, month); const payments = summary.payments; const hasPayments = payments.length > 0 && !summary.legacyPaid; const canPay = !summary.legacyPaid && summary.remainingCents > 0;
            const payModal = { type: "statementPayment", cardId: c.id, month };
            return (
              <Card key={c.id} className="p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white" style={{ backgroundColor: c.color || CARD_BLUE }}><CreditCard size={20} /></div>
                      <div>
                        <p className="text-base font-bold mb-1">{c.name}</p>
                        <p className="text-xs font-semibold" style={{ color: MUTED }}>{c.brand} · <Dot color={profileColor(data, c.profileKey)} />{profileName(c.profileKey)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button aria-label={`Editar cartão ${c.name}`} onClick={() => setModal({ type: "card", item: c })} className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/5 cursor-pointer shrink-0" style={{ color: MUTED }}><Pencil size={15} /></button>
                      <button aria-label={`Excluir cartão ${c.name}`} onClick={() => setRemoveCardId(c.id)} className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/5 cursor-pointer shrink-0" style={{ color: EXPENSE }}><Trash2 size={15} /></button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-3.5 border-t border-b mb-4" style={{ borderColor: BORDER }}><div><span className="block text-xs font-bold uppercase mb-1" style={{ color: MUTED }}>Fatura de {fmtMonthLabel(month)}</span><span className="text-xs font-semibold" style={{ color: (Number(c.closingDay) || 1) === 1 ? "#B45309" : MUTED }}>{cycleLabel(c)}</span><span className="block text-xs font-semibold mt-0.5" style={{ color: MUTED }}>{`Vence em ${fmtDate(statementDueDate(month, c.closingDay, c.dueDay))}`}</span></div><span className="text-xl font-black"><Money value={total} tone={total > 0 ? "expense" : undefined} /></span></div>
                  {hasPayments && <StatementProgress summary={summary} testId={`statement-progress-${c.id}`} />}
                  {canPay && (
                    <div className="grid grid-cols-2 gap-2 mb-4">
                      <Btn variant="ghost" className="w-full min-h-[44px]" onClick={() => setModal({ ...payModal, blank: true })}>Pagar parte</Btn>
                      <Btn variant="couple" className="w-full min-h-[44px]" onClick={() => setModal(payModal)}>Pagar o resto</Btn>
                    </div>
                  )}
                  {hasPayments && (
                    <div className="mb-4">
                      <span className="block text-xs font-bold uppercase mb-1" style={{ color: MUTED }}>Pagamentos</span>
                      {payments.map((p) => { const when = fmtDate(p.date).slice(0, 5); return (
                        <div key={p.id} className="flex items-center justify-between py-1.5 text-sm gap-2">
                          <span className="flex-1 font-bold" style={{ color: MUTED }}>Pagamento em {when}</span>
                          <span className="font-bold money-value">{fmtCurrency(p.amount)}</span>
                          <button aria-label={`Editar pagamento de ${when}`} onClick={() => setModal({ type: "statementPayment", cardId: c.id, month, item: p })} className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/5 cursor-pointer shrink-0" style={{ color: MUTED }}><Pencil size={14} /></button>
                          <button aria-label={`Excluir pagamento de ${when}`} onClick={() => setConfirmDeletePaymentId(p.id)} className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/5 cursor-pointer shrink-0" style={{ color: EXPENSE }}><Trash2 size={14} /></button>
                        </div>
                      ); })}
                    </div>
                  )}
                  {rows.length > 0 && <span className="block text-xs font-bold uppercase mb-1" style={{ color: MUTED }}>Compras</span>}
                  {rows.map((r) => (
                    <div key={r.id} className="flex items-center justify-between py-2 text-sm gap-2">
                      <button onClick={() => setModal({ type: "cardPurchase", cardId: c.id, item: r.purchase })} className="flex-1 text-left cursor-pointer"><span className="font-bold">{r.description} {r.of > 1 && `(${r.number}/${r.of})`}</span></button>
                      <span className="font-bold money-value">{fmtCurrency(r.amount)}</span><button aria-label={`Excluir compra ${r.description}`} className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/5 cursor-pointer shrink-0" onClick={() => setConfirmDeletePurchaseId(r.purchase.id)} style={{ color: EXPENSE }}><Trash2 size={14} /></button>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between mt-4 pt-4 border-t" style={{ borderColor: BORDER }}>{hasPayments ? <span /> : <button onClick={() => togglePaidStatement(c.id, month)} className="text-sm font-bold flex items-center gap-2 cursor-pointer" style={{ color: paid ? INCOME : MUTED }}>{paid ? <><Check size={14} aria-hidden="true" /> Fatura Paga</> : "Marcar como paga"}</button>}<button onClick={() => setModal({ type: "cardPurchase", cardId: c.id })} className="text-sm font-bold cursor-pointer" style={{ color: COUPLE }}>+ Compra</button></div>
              </Card>
            );
          })}
        </div>
      )}
      {archivedCards.length > 0 && (
        <div className="mt-8">
          <button onClick={() => setShowArchived((v) => !v)} className="text-sm font-bold cursor-pointer" style={{ color: MUTED }}>Arquivados ({archivedCards.length})</button>
          {showArchived && archivedCards.map((c) => (
            <Card key={c.id} className="p-4 mt-3 flex items-center justify-between gap-3">
              <span className="text-sm font-bold">{c.name} <span style={{ color: MUTED }}>· {profileName(c.profileKey)}</span></span>
              <div className="flex items-center gap-1">
                <button aria-label={`Reativar cartão ${c.name}`} onClick={() => { setData((prev) => setCardActive(prev, c.id, true)); showToast("Cartão reativado"); }} className="px-3 py-1.5 text-xs font-bold rounded-lg hover:bg-black/5" style={{ color: COUPLE }}>Reativar</button>
                <button aria-label={`Excluir cartão ${c.name}`} onClick={() => setRemoveCardId(c.id)} className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/5 cursor-pointer shrink-0" style={{ color: EXPENSE }}><Trash2 size={15} /></button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {removeCard && <CardRemoveDialog card={removeCard} purchaseCount={(data.cardPurchases || []).filter((p) => p.cardId === removeCard.id).length} setData={setData} showToast={showToast} onClose={() => setRemoveCardId(null)} />}
      {confirmDeletePaymentId && <ConfirmDialog title="Excluir pagamento?" message="O valor volta a faltar na fatura." onConfirm={() => { removeItem("statementPayments", confirmDeletePaymentId); setConfirmDeletePaymentId(null); showToast("Pagamento excluído"); }} onClose={() => setConfirmDeletePaymentId(null)} />}
      {confirmDeletePurchaseId && <ConfirmDialog title="Excluir compra?" message="Removerá de todas as faturas." onConfirm={() => { removeItem("cardPurchases", confirmDeletePurchaseId); setConfirmDeletePurchaseId(null); showToast("Excluída"); }} onClose={() => setConfirmDeletePurchaseId(null)} />}
    </div>
  );
}
