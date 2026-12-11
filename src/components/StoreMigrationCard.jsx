import React, { useState } from "react";
import { planMigration } from "../lib/store/migrate";
import { fmtCurrency } from "../lib/format";

const MUTED = "var(--c-muted, #6E6E63)";
const LABELS = [
  ["transactions", "Lançamentos"],
  ["cards", "Cartões"],
  ["cardPurchases", "Compras no cartão"],
  ["investments", "Investimentos"],
  ["goals", "Metas"],
];

// Simulação do novo formato de armazenamento: roda no navegador e NÃO grava nada.
export default function StoreMigrationCard({ data }) {
  const [report, setReport] = useState(null);

  return (
    <div className="p-6 rounded-2xl border" style={{ backgroundColor: "var(--c-card, #fff)", borderColor: "var(--c-border-soft, #E6E2D6)" }}>
      <p className="text-base font-bold mb-1">Novo formato de armazenamento</p>
      <p className="text-xs mb-4" style={{ color: MUTED }}>
        Confere, sem gravar nada, se seus dados cabem no formato novo (sem o limite de 1 MB).
      </p>
      <button
        onClick={() => setReport(planMigration(data).report)}
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer shadow-sm"
        style={{ backgroundColor: "transparent", border: "1px solid var(--c-border-soft, #E6E2D6)" }}
      >
        Simular migração
      </button>

      {report && (
        <div className="mt-4 text-xs space-y-3" role="status">
          {report.ok ? (
            <p className="font-bold" style={{ color: "var(--c-income, #2F6B4F)" }}>Tudo conferido</p>
          ) : (
            <div>
              <p className="font-bold" style={{ color: "var(--c-expense, #B3452F)" }}>Encontramos problemas. Nada foi alterado.</p>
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
        </div>
      )}
    </div>
  );
}
