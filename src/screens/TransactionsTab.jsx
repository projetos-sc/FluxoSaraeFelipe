import React, { useState } from "react";
import { Receipt, Trash2, ArrowUpCircle, ArrowDownCircle, Search, Copy } from "lucide-react";
import { BORDER, COUPLE, EXPENSE, EXPENSE_BG, INCOME, INCOME_BG, MUTED, PANEL_TINT, inputCls, inputStyle, profileColor } from "../theme";
import { Money, SectionTitle, Card, ConfirmDialog, EmptyState, Dot } from "../components/ui";
import { todayStr } from "../lib/dates";
import { sumMoney } from "../lib/money";
import { transactionStatusInfo, groupByDay, dayLabel } from "../lib/transactions";

export default function TransactionsTab({ data, month, profileFilter, profileName, setModal, removeItem, addItem, updateItem, showToast, togglePaidStatement }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const scopedItems = (data.transactions || [])
    .filter((t) =>
      t.date &&
      t.date.startsWith(month) &&
      (profileFilter === "all"
        ? (t.profileKey === "p1" || t.profileKey === "p2")
        : t.profileKey === profileFilter)
    );

  const pendingItems = scopedItems.filter((t) => t.status === "pending");
  const lateItems = scopedItems.filter(
    (t) => t.direction === "out" && t.status === "pending" && t.date < todayStr()
  );
  const paidItems = scopedItems.filter(
    (t) => t.direction === "out" && (t.status || "paid") === "paid"
  );
  const receivedItems = scopedItems.filter(
    (t) => t.direction === "in" && (t.status || "received") === "received"
  );

  const summary = {
    pending: {
      label: "Pendentes",
      amount: sumMoney(pendingItems.map((t) => t.amount)),
      count: pendingItems.length,
      color: COUPLE,
      bg: PANEL_TINT,
    },
    late: {
      label: "Atrasadas",
      amount: sumMoney(lateItems.map((t) => t.amount)),
      count: lateItems.length,
      color: EXPENSE,
      bg: EXPENSE_BG,
    },
    paid: {
      label: "Pagas",
      amount: sumMoney(paidItems.map((t) => t.amount)),
      count: paidItems.length,
      color: INCOME,
      bg: INCOME_BG,
    },
    received: {
      label: "Recebidos",
      amount: sumMoney(receivedItems.map((t) => t.amount)),
      count: receivedItems.length,
      color: INCOME,
      bg: INCOME_BG,
    },
  };

  const filterItems = (items) => {
    const term = search.trim().toLowerCase();
    return items
      .filter((t) => {
        if (statusFilter === "pending" && t.status !== "pending") return false;
        if (statusFilter === "late" && !(t.direction === "out" && t.status === "pending" && t.date < todayStr())) return false;
        if (statusFilter === "paid" && !(t.direction === "out" && (t.status || "paid") === "paid")) return false;
        if (statusFilter === "received" && !(t.direction === "in" && (t.status || "received") === "received")) return false;
        return !term ||
          String(t.description || "").toLowerCase().includes(term) ||
          String(t.category || "").toLowerCase().includes(term) ||
          String(t.bank || "").toLowerCase().includes(term);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  };

  const items = filterItems(scopedItems);
  const days = groupByDay(items);
  const today = todayStr();

  const toggleFilter = (key) => {
    setStatusFilter((prev) => (prev === key ? "all" : key));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <SectionTitle subtitle={`${scopedItems.length} registros no mês`}>Lançamentos</SectionTitle>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 mb-5">
        {["pending", "late", "paid", "received"].map((key) => {
          const card = summary[key];
          const active = statusFilter === key;
          return (
            <button
              key={key}
              onClick={() => toggleFilter(key)}
              className="text-left cursor-pointer"
              title={`Filtrar por ${card.label.toLowerCase()}`}
            >
              <Card
                className="p-4 sm:p-5 h-full hover:shadow-md transition-all"
                style={{
                  borderColor: active ? card.color : BORDER,
                  boxShadow: active ? `0 0 0 2px ${card.color}33` : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-xs font-black uppercase tracking-wider truncate" style={{ color: card.color }}>
                    {card.label}
                  </p>
                  {active && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: card.color }} />}
                </div>
                <p className="text-lg sm:text-xl font-black truncate"><Money value={card.amount} tone={key === "late" || key === "paid" ? "expense" : key === "received" ? "income" : undefined} /></p>
                <p className="text-xs font-semibold mt-1" style={{ color: MUTED }}>
                  {card.count} {card.count === 1 ? "lançamento" : "lançamentos"}
                </p>
              </Card>
            </button>
          );
        })}
      </div>

      {statusFilter !== "all" && (
        <div className="flex items-center justify-between mb-4 px-1">
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: MUTED }}>
            Exibindo: {summary[statusFilter].label}
          </p>
          <button onClick={() => setStatusFilter("all")} className="text-xs font-bold underline cursor-pointer" style={{ color: COUPLE }}>
            Mostrar todos
          </button>
        </div>
      )}

      <div className="relative mb-6">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2" style={{ color: MUTED }} />
        <input
          className={inputCls}
          style={{ ...inputStyle, paddingLeft: 44 }}
          placeholder="Buscar..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {items.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            icon={Receipt}
            title={statusFilter === "all" ? "Nenhum lançamento" : "Nenhum lançamento neste filtro"}
            hint={statusFilter === "all" ? "Cadastre suas receitas e despesas nesta área." : "Clique novamente no indicador para voltar a visualizar todos."}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          {days.map((day) => (
            <div key={day.date}>
              <div className="flex items-baseline justify-between px-2 mb-2">
                <h3 className="text-xs font-black uppercase tracking-wider" style={{ color: MUTED }}>{dayLabel(day.date, today)}</h3>
                <span className="text-xs font-bold"><Money value={day.net} tone={day.net > 0 ? "income" : day.net < 0 ? "expense" : undefined} /></span>
              </div>
              <Card>
          {day.items.map((t, i) => (
            <div key={t.id} className="flex items-center gap-3 sm:gap-4 px-4 sm:px-6 py-4 hover:bg-black/5 transition-colors" style={{ borderTop: i > 0 ? `1px solid ${BORDER}` : "none" }}>
              <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0 cursor-pointer" onClick={() => { if (!t.isCardStatement) setModal({ type: "transaction", item: t }); }}>
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-sm" style={{ backgroundColor: t.direction === "in" ? INCOME_BG : EXPENSE_BG }}>
                  {t.direction === "in"
                    ? <ArrowUpCircle size={19} style={{ color: INCOME }} />
                    : <ArrowDownCircle size={19} style={{ color: EXPENSE }} />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate mb-1">{t.description}</p>
                  <p className="text-xs font-semibold break-words" style={{ color: MUTED }}>
                    {t.category} · <Dot color={profileColor(data, t.profileKey)} />{profileName(t.profileKey)}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <span className="text-sm sm:text-base font-black">
                  <Money value={t.amount} tone={t.direction === "in" ? "income" : "expense"} />
                </span>
                {(() => {
                  const status = transactionStatusInfo(t);
                  const isLate = t.direction === "out" && t.status === "pending" && t.date < todayStr();
                  const label = isLate ? "Atrasada" : status.label;
                  const color = isLate ? EXPENSE : status.color;
                  const bg = isLate ? EXPENSE_BG : status.bg;
                  const nextLabel = status.nextLabel;
                  return (
                    <button
                      onClick={() => {
                        if (t.isStatementPayment) return;
                        if (t.isCardStatement && t.hasPayments) { setModal({ type: "statementPayment", cardId: t.cardId, month: t.statementMonth }); return; }
                        if (t.isCardStatement) togglePaidStatement(t.cardId, t.statementMonth);
                        else updateItem("transactions", t.id, { status: status.nextStatus });
                        showToast(status.nextStatus === "pending" ? "Marcado como pendente" : status.nextLabel + " com sucesso");
                      }}
                      className={"px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wide border " + (t.isStatementPayment ? "cursor-default" : "cursor-pointer hover:opacity-80 transition-opacity")}
                      style={{ color, backgroundColor: bg, borderColor: color + "55" }}
                      title={t.isStatementPayment ? "Pagamento de fatura; edite em Cartões" : t.isCardStatement && t.hasPayments ? "Pagar o resto da fatura" : "Marcar como " + nextLabel.toLowerCase()}
                    >
                      {label}
                    </button>
                  );
                })()}
              </div>

              <div className="flex items-center gap-0.5 sm:gap-1.5">
                {!t.isCardStatement && (<button onClick={() => { const { id, ...rest } = t; addItem("transactions", { ...rest, date: todayStr() }); showToast("Duplicado"); }} className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/5 cursor-pointer shrink-0" style={{ color: MUTED }} title="Duplicar lançamento"><Copy size={16} /></button>)}
                {t.isCardStatement
                  ? <span className="p-2.5 text-xs font-bold uppercase" style={{ color: MUTED }} title="Gerada pelos cartões">Auto</span>
                  : <button onClick={() => setConfirmDeleteId(t.id)} className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/5 cursor-pointer shrink-0" style={{ color: EXPENSE }} title="Excluir lançamento"><Trash2 size={16} /></button>}
              </div>
            </div>
          ))}
              </Card>
            </div>
          ))}
        </div>
      )}

      {confirmDeleteId && (
        <ConfirmDialog
          title="Excluir?"
          message="Apagar lançamento permanentemente?"
          onConfirm={() => { removeItem("transactions", confirmDeleteId); setConfirmDeleteId(null); showToast("Excluído"); }}
          onClose={() => setConfirmDeleteId(null)}
        />
      )}
    </div>
  );
}
