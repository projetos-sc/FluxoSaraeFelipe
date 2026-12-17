const EPS = 1e-9;

/**
 * Porcentagens inteiras de cada valor sobre o total, somando sempre 100 (método do maior resto):
 * o que sobra do arredondamento vai para quem tem a maior parte fracionária; empate: o primeiro.
 * Sem total positivo devolve zeros.
 */
export function sharePercents(values) {
  const total = values.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return values.map(() => 0);
  const raw = values.map((v) => (Math.max(0, v) / total) * 100);
  const out = raw.map((r) => Math.floor(r + EPS));
  let left = 100 - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r + EPS) }))
    .sort((a, b) => (Math.abs(b.frac - a.frac) < EPS ? a.i - b.i : b.frac - a.frac));
  for (let k = 0; left > 0 && k < order.length; k += 1, left -= 1) out[order[k].i] += 1;
  return out;
}
