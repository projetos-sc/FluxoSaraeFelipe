const TZ = "America/Sao_Paulo";
const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// "YYYY-MM-DD" no horário de Brasília (não em UTC).
export const todayStr = (now = new Date()) => dayFormatter.format(now);

// "YYYY-MM" no horário de Brasília.
export const currentMonthStr = (now = new Date()) => todayStr(now).slice(0, 7);

// Soma (ou subtrai) meses de "YYYY-MM". Mês vazio vira o mês corrente.
export const addMonths = (month, delta) => {
  if (!month) return currentMonthStr();
  const [year, mon] = String(month).split("-").map(Number);
  const d = new Date(year, (mon || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

// Datas "AAAA-MM-DD" e meses "AAAA-MM" reais (rejeita 2026-02-31 e 2026-13).
export const isValidDateStr = (value) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  return probe.getUTCFullYear() === y && probe.getUTCMonth() === mo - 1 && probe.getUTCDate() === d;
};
export const isValidMonthStr = (value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(value || ""));
