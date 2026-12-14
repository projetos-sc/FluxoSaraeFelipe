import React from "react";
import { BORDER, INCOME, MUTED } from "../theme";
import { fmtCurrency } from "../lib/format";
import { fromCents } from "../lib/money";

const AMBER = "#B45309";

// Quanto da fatura já foi pago: barra + "Pago" e "Falta" (ou "Quitada" / "Pago a mais").
export default function StatementProgress({ summary, testId }) {
  const { totalCents, paidCents, remainingCents, overpaidCents } = summary;
  const over = overpaidCents > 0;
  const pct = totalCents <= 0 ? (paidCents > 0 ? 100 : 0) : Math.min(100, Math.round((paidCents * 100) / totalCents));
  const right = over ? `Pago a mais ${fmtCurrency(fromCents(overpaidCents))}` : remainingCents === 0 ? "Quitada" : `Falta ${fmtCurrency(fromCents(remainingCents))}`;
  return (
    <div className="mb-4">
      <div role="progressbar" aria-label="Fatura paga" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: BORDER }}>
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: over ? AMBER : INCOME }} />
      </div>
      <p data-testid={testId} className="flex items-center justify-between gap-3 text-sm font-black mt-2">
        <span style={{ color: INCOME }}>{`Pago ${fmtCurrency(fromCents(paidCents))}`}</span>
        <span style={{ color: over ? AMBER : remainingCents === 0 ? INCOME : MUTED }}>{right}</span>
      </p>
    </div>
  );
}
