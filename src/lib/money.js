// Dinheiro é gravado em reais; somas e parcelas são feitas em centavos inteiros.
export const toCents = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};

export const fromCents = (cents) => Math.round(Number(cents) || 0) / 100;

export const addMoney = (a, b) => fromCents(toCents(a) + toCents(b));

export const sumMoney = (values) => fromCents((values || []).reduce((sum, v) => sum + toCents(v), 0));

export function splitInstallments(totalCents, count) {
  const n = Math.max(1, Math.floor(Number(count)) || 1);
  const base = Math.floor(totalCents / n);
  const parts = Array(n).fill(base);
  parts[n - 1] = totalCents - base * (n - 1);
  return parts;
}

export const INVALID_AMOUNT_MESSAGE = "Informe um valor maior que zero";

export function parsePositiveMoney(value, allowZero = false) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  if (n < 0 || (n === 0 && !allowZero)) return null;
  return fromCents(toCents(n));
}
