export const fmtCurrency = (n) => (Number(n) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const fmtDate = (s) => {
  if (!s) return "";
  const d = new Date(s + "T00:00:00");
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
};

export const fmtMonthLabel = (m) => {
  if (!m) return "";
  const d = new Date(m + "-01T00:00:00");
  const label = d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });
  return label.charAt(0).toUpperCase() + label.slice(1);
};

// Lê um valor digitado em formato brasileiro ("1.234,56", "12,5") ou simples ("1234.56").
// Ponto sozinho com 3 dígitos depois ("1.500") conta como milhar; "1.5" e "0.500" continuam decimais.
// Devolve null quando não é um número.
export const parseDecimal = (input) => {
  if (typeof input === "number") return Number.isFinite(input) ? input : null;
  if (typeof input !== "string") return null;
  let s = input.trim();
  if (!s) return null;
  if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "").replace(",", ".");
  else if (s.includes(",")) s = s.replace(",", ".");
  // Só pontos, em grupos de 3 dígitos ("1.500", "1.234.567"): são separadores de milhar.
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
