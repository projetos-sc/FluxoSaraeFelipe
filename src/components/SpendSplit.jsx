import React from "react";
import { Card, Dot } from "./ui";
import { fmtCurrency } from "../lib/format";
import { sumMoney } from "../lib/money";
import { sharePercents } from "../lib/split";
import { INK, MUTED, MUTED_PANEL } from "../theme";

/**
 * Quanto cada pessoa gastou no mês, em uma barra única dividida nas cores de cada um.
 * `rows`: [{ key, name, color, value }]. Sem nenhuma despesa, não mostra nada.
 */
export default function SpendSplit({ rows }) {
  const total = sumMoney(rows.map((r) => r.value));
  if (!(total > 0)) return null;
  const pct = sharePercents(rows.map((r) => r.value));
  const label = rows.map((r, i) => (pct[i] > 0 ? `${r.name} ${pct[i]}%` : null)).filter(Boolean).join(", ");
  return (
    <Card className="p-6 mb-6">
      <p className="text-sm font-bold uppercase tracking-wider mb-4" style={{ color: INK }}>Despesas por pessoa</p>
      <div role="img" aria-label={label} className="flex h-3 rounded-full overflow-hidden" style={{ backgroundColor: MUTED_PANEL }}>
        {rows.map((r) => (r.value > 0
          ? <div key={r.key} data-seg={r.key} style={{ width: `${(r.value / total) * 100}%`, backgroundColor: r.color }} />
          : null))}
      </div>
      <div className="mt-4 space-y-2">
        {rows.map((r, i) => (
          <div key={r.key} data-testid={`spend-split-${r.key}`} className="flex items-center justify-between gap-3 text-sm font-semibold">
            <span className="flex items-center min-w-0" style={{ color: INK }}><Dot color={r.color} /><span className="truncate">{r.name}</span></span>
            <span className="shrink-0" style={{ color: MUTED }}><span className="money-value">{fmtCurrency(r.value)}</span> · {pct[i]}%</span>
          </div>
        ))}
      </div>
    </Card>
  );
}
