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
