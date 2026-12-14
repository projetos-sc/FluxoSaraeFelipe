import React, { useState } from "react";
import { CreditCard, Plus, Trash2, Pencil } from "lucide-react";
import { BORDER, CARD_BLUE, COUPLE, EXPENSE, INCOME, MUTED, profileColor } from "../theme";
import { Money, SectionTitle, Card, Btn, ConfirmDialog, EmptyState, Dot } from "../components/ui";
import CardRemoveDialog from "../components/CardRemoveDialog";
import { fmtCurrency, fmtDate, fmtMonthLabel } from "../lib/format";
import { installmentsForCardMonth, setCardActive, statementDueDate, statementSummary } from "../lib/cards";
import { fromCents } from "../lib/money";

const cycleLabel = (c) => {
  const closing = Number(c.closingDay) || 1;
  return `Fecha dia ${closing}${closing === 1 ? " — confira o dia de fechamento" : ""} · vence dia ${c.dueDay}`;
};

export default function CardsTab({ data, month, profileFilter, profileName, setModal, removeItem, paidStatements, togglePaidStatement, showToast, setData }) {
  const [removeCardId, setRemoveCardId] = useState(null); const [showArchived, setShowArchived] = useState(false); const [confirmDeletePurchaseId, setConfirmDeletePurchaseId] = useState(null); const [confirmDeletePaymentId, setConfirmDeletePaymentId] = useState(null);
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
            const total = rows.reduce((s, r) => s + r.amount, 0);
            const summary = statementSummary(data, c.id, month); const payments = summary.payments; const hasPayments = !summary.legacyPaid && payments.length > 0;
            const canPay = !summary.legacyPaid && summary.remainingCents > 0;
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
                      <button aria-label={`Editar cartão ${c.name}`} onClick={() => setModal({ type: "card", item: c })} className="p-2 hover:bg-black/5 rounded-lg" style={{ color: MUTED }}><Pencil size={15} /></button>
                      <button aria-label={`Excluir cartão ${c.name}`} onClick={() => setRemoveCardId(c.id)} className="p-2 hover:bg-black/5 rounded-lg" style={{ color: EXPENSE }}><Trash2 size={15} /></button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-3.5 border-t border-b mb-4" style={{ borderColor: BORDER }}><div><span className="block text-xs font-bold uppercase mb-1" style={{ color: MUTED }}>Fatura de {fmtMonthLabel(month)}</span><span className="text-[11px] font-semibold" style={{ color: (Number(c.closingDay) || 1) === 1 ? "#B45309" : MUTED }}>{cycleLabel(c)}</span><span className="block text-[11px] font-semibold mt-0.5" style={{ color: MUTED }}>{`Vence em ${fmtDate(statementDueDate(month, c.closingDay, c.dueDay))}`}</span></div><span className="text-xl font-black"><Money value={total} tone={total > 0 ? "expense" : undefined} /></span></div>
                  {rows.map((r) => (
                    <div key={r.id} className="flex items-center justify-between py-2 text-sm gap-2">
                      <button onClick={() => setModal({ type: "cardPurchase", cardId: c.id, item: r.purchase })} className="flex-1 text-left cursor-pointer"><span className="font-bold">{r.description} {r.of > 1 && `(${r.number}/${r.of})`}</span></button>
                      <span className="font-bold money-value">{fmtCurrency(r.amount)}</span><button aria-label={`Excluir compra ${r.description}`} onClick={() => setConfirmDeletePurchaseId(r.purchase.id)} style={{ color: EXPENSE }}><Trash2 size={14} /></button>
                    </div>
                  ))}
                  {hasPayments && (
                    <div className="mt-3 pt-3 border-t" style={{ borderColor: BORDER }}>
                      <span className="block text-xs font-bold uppercase mb-1" style={{ color: MUTED }}>Pagamentos</span>
                      {payments.map((p) => (
                        <div key={p.id} className="flex items-center justify-between py-1.5 text-sm gap-2">
                          <button onClick={() => setModal({ type: "statementPayment", cardId: c.id, month, item: p })} className="flex-1 text-left cursor-pointer font-bold">{fmtDate(p.date)}</button>
                          <span className="font-bold money-value">{fmtCurrency(p.amount)}</span>
                          <button aria-label={`Excluir pagamento de ${fmtDate(p.date)}`} onClick={() => setConfirmDeletePaymentId(p.id)} style={{ color: EXPENSE }}><Trash2 size={14} /></button>
                        </div>
                      ))}
                      <p className="text-sm font-black mt-1" style={{ color: summary.overpaidCents > 0 ? EXPENSE : MUTED }}>
                        {summary.overpaidCents > 0 ? `Pago a mais ${fmtCurrency(fromCents(summary.overpaidCents))}` : <>{`Pago ${fmtCurrency(fromCents(summary.paidCents))}`} · {`Falta ${fmtCurrency(fromCents(summary.remainingCents))}`}</>}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between mt-4 pt-4 border-t" style={{ borderColor: BORDER }}>{hasPayments
                  ? <span className="text-sm font-bold" style={{ color: summary.remainingCents === 0 ? INCOME : MUTED }}>{summary.remainingCents === 0 ? "✅ Fatura quitada" : "Fatura em andamento"}</span>
                  : <button onClick={() => togglePaidStatement(c.id, month)} className="text-sm font-bold flex items-center gap-2 cursor-pointer" style={{ color: summary.legacyPaid ? INCOME : MUTED }}>{summary.legacyPaid ? "✅ Fatura Paga" : "Marcar como paga"}</button>}<button onClick={() => setModal({ type: "cardPurchase", cardId: c.id })} className="text-sm font-bold cursor-pointer" style={{ color: COUPLE }}>+ Compra</button></div>
                {canPay && (
                  <div className="flex items-center gap-4 mt-3">
                    <button onClick={() => setModal({ type: "statementPayment", cardId: c.id, month, blank: true })} className="text-sm font-bold cursor-pointer" style={{ color: COUPLE }}>Pagar parte</button>
                    <button onClick={() => setModal({ type: "statementPayment", cardId: c.id, month })} className="text-sm font-bold cursor-pointer" style={{ color: COUPLE }}>Pagar o resto</button>
                  </div>
                )}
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
                <button aria-label={`Excluir cartão ${c.name}`} onClick={() => setRemoveCardId(c.id)} className="p-2 hover:bg-black/5 rounded-lg" style={{ color: EXPENSE }}><Trash2 size={15} /></button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {removeCard && <CardRemoveDialog card={removeCard} purchaseCount={(data.cardPurchases || []).filter((p) => p.cardId === removeCard.id).length} setData={setData} showToast={showToast} onClose={() => setRemoveCardId(null)} />}
      {confirmDeletePaymentId && <ConfirmDialog title="Excluir pagamento?" message="A fatura volta a mostrar esse valor como pendente." onConfirm={() => { removeItem("statementPayments", confirmDeletePaymentId); setConfirmDeletePaymentId(null); showToast("Pagamento excluído"); }} onClose={() => setConfirmDeletePaymentId(null)} />}
      {confirmDeletePurchaseId && <ConfirmDialog title="Excluir compra?" message="Removerá de todas as faturas." onConfirm={() => { removeItem("cardPurchases", confirmDeletePurchaseId); setConfirmDeletePurchaseId(null); showToast("Excluída"); }} onClose={() => setConfirmDeletePurchaseId(null)} />}
    </div>
  );
}
