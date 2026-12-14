import React, { useState, useEffect } from "react";
import { planMigration, runMigration, readLegacyData } from "../lib/store/migrate";
import { rollbackToLegacy } from "../lib/store/rollback";
import { fmtCurrency } from "../lib/format";

const MUTED = "var(--c-muted, #6E6E63)";
const INK = "var(--c-ink, #1E251D)";
const SURFACE = "var(--c-surface, #FFFFFF)";
const BORDER = "var(--c-border, #E2DFD2)";
const BORDER_SOFT = "var(--c-border-soft, #D1CEC0)";
const INCOME = "var(--c-income, #2F6B4C)";
const EXPENSE = "var(--c-expense, #9C3A27)";
const LABELS = [
  ["transactions", "Lançamentos"],
  ["cards", "Cartões"],
  ["cardPurchases", "Compras no cartão"],
  ["statementPayments", "Pagamentos de fatura"],
  ["investments", "Investimentos"],
  ["goals", "Metas"],
];

// Simulação do novo formato de armazenamento: roda no navegador e NÃO grava nada.
const BTN = "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer shadow-sm";
const reload = () => window.location.reload();

export default function StoreMigrationCard({ data, db, appId, storeMode = "legacy" }) {
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState(null); // { ok, text }

  // Depois de migrar ou voltar, este aparelho ainda estaria no formato antigo: recarrega sozinho para que
  // nenhuma edição feita nesse intervalo vá para o documento errado. O botão continua para quem não quiser esperar.
  useEffect(() => {
    if (!outcome?.ok) return undefined;
    const t = setTimeout(reload, 3000);
    return () => clearTimeout(t);
  }, [outcome]);

  const migrate = async () => {
    const msg =
      "Migrar para o novo formato?\n\n" +
      "• Você já exportou o backup JSON em Ajustes?\n" +
      "• Feche o app nos dois aparelhos antes de continuar e reabra depois.\n" +
      "• O documento antigo NÃO é apagado, e dá para voltar ao formato antigo.";
    if (!window.confirm(msg)) return;
    setBusy(true);
    setOutcome(null);
    try {
      const res = await runMigration({ db, appId, currentData: data, deps: { readLegacy: () => readLegacyData({ db, appId }) } });
      setOutcome({ ok: true, text: `Migração concluída (${res?.docCount ?? "?"} documentos). O app vai recarregar sozinho em instantes; depois reabra o outro aparelho.` });
    } catch (e) {
      setOutcome({ ok: false, text: e?.message || "A migração falhou. Nada foi alterado no formato antigo." });
    } finally {
      setBusy(false);
    }
  };

  const rollback = async () => {
    const msg =
      "Voltar ao formato antigo?\n\n" +
      "Seus dados atuais serão copiados de volta para o documento antigo, com uma cópia de segurança antes. " +
      "Recarregue o app nos dois aparelhos depois.";
    if (!window.confirm(msg)) return;
    setBusy(true);
    setOutcome(null);
    try {
      await rollbackToLegacy({ db, appId, currentData: data, deps: { readLegacy: () => readLegacyData({ db, appId }) } });
      setOutcome({ ok: true, text: "Voltamos ao formato antigo. O app vai recarregar sozinho em instantes; depois reabra o outro aparelho." });
    } catch (e) {
      setOutcome({ ok: false, text: e?.message || "Não foi possível voltar ao formato antigo." });
    } finally {
      setBusy(false);
    }
  };

  const outcomeBlock = outcome && (
    <div className="mt-4 text-xs space-y-2" role="status">
      <p className="font-bold" style={{ color: outcome.ok ? INCOME : EXPENSE }}>{outcome.text}</p>
      {outcome.ok && (
        <button onClick={reload} className={BTN} style={{ backgroundColor: "transparent", color: INK, border: "1px solid " + BORDER_SOFT }}>
          Recarregar agora
        </button>
      )}
    </div>
  );

  if (storeMode === "cloud") {
    return (
      <div className="p-6 rounded-2xl border" style={{ backgroundColor: SURFACE, borderColor: BORDER, color: INK }}>
        <p className="text-base font-bold mb-1">Novo formato de armazenamento</p>
        <p className="text-sm font-bold mb-1" style={{ color: INCOME }}>Formato novo ativo</p>
        <p className="text-xs mb-4" style={{ color: MUTED }}>
          Seus dados estão guardados item a item. O documento antigo foi mantido como cópia.
        </p>
        <button onClick={rollback} disabled={busy} className={BTN} style={{ backgroundColor: "transparent", color: EXPENSE, border: "1px solid " + BORDER_SOFT }}>
          Voltar ao formato antigo
        </button>
        {outcomeBlock}
      </div>
    );
  }

  return (
    <div className="p-6 rounded-2xl border" style={{ backgroundColor: SURFACE, borderColor: BORDER, color: INK }}>
      <p className="text-base font-bold mb-1">Novo formato de armazenamento</p>
      <p className="text-xs mb-4" style={{ color: MUTED }}>
        Confere, sem gravar nada, se seus dados cabem no formato novo (sem o limite de 1 MB).
      </p>
      <button
        onClick={() => setReport(planMigration(data).report)}
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer shadow-sm"
        style={{ backgroundColor: "transparent", color: INK, border: "1px solid " + BORDER_SOFT }}
      >
        Simular migração
      </button>

      {report && (
        <div className="mt-4 text-xs space-y-3" role="status">
          {report.ok ? (
            <p className="font-bold" style={{ color: INCOME }}>Tudo conferido</p>
          ) : (
            <div>
              <p className="font-bold" style={{ color: EXPENSE }}>Encontramos problemas. Nada foi alterado.</p>
              <ul className="list-disc pl-5 mt-1">
                {report.errors.map((e, i) => (
                  <li key={i}>{e.kind}{e.key ? ` (${e.key})` : ""}: {e.reason}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {LABELS.map(([kind, label]) => (
              <div key={kind}>
                <span style={{ color: MUTED }}>{label}</span>
                <p className="font-black text-base" data-testid={`sim-${kind}`}>{report.counts[kind] ?? 0}</p>
              </div>
            ))}
            <div>
              <span style={{ color: MUTED }}>Soma dos lançamentos</span>
              <p className="font-black text-base">{fmtCurrency((report.sumsCents["transactions.amount"] || 0) / 100)}</p>
            </div>
            <div>
              <span style={{ color: MUTED }}>Documentos novos</span>
              <p className="font-black text-base" data-testid="sim-docs">{report.docCount}</p>
            </div>
            <div>
              <span style={{ color: MUTED }}>Maior documento</span>
              <p className="font-black text-base">{Math.max(1, Math.round(report.maxDocBytes / 1024))} KB</p>
            </div>
          </div>
          <p style={{ color: MUTED }}>
            Depois de migrar, a ordem de exibição de cartões, metas e investimentos pode mudar em relação à ordem em que foram criados.
          </p>
          {report.ok && (
            <button onClick={migrate} disabled={busy} className={BTN} style={{ backgroundColor: INK, color: SURFACE }}>
              {busy ? "Migrando…" : "Migrar agora"}
            </button>
          )}
        </div>
      )}
      {outcomeBlock}
    </div>
  );
}
