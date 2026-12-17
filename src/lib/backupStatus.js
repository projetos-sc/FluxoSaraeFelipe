import { todayStr } from "./dates";

// Mais de 2 dias sem cópia diária já merece atenção; 7 dias é o mesmo limite do lembrete de exportar.
export const DAILY_WARN_AFTER_DAYS = 2;
export const EXPORT_WARN_AFTER_DAYS = 7;

const DAY = 24 * 60 * 60 * 1000;
const utc = (d) => { const [y, m, day] = d.split("-").map(Number); return Date.UTC(y, m - 1, day); };

/** Dias de calendário entre duas datas "AAAA-MM-DD" (sem horário, então sem erro de fuso). */
export function daysBetween(from, to) { return Math.round((utc(to) - utc(from)) / DAY); }

/** "hoje (17/12)", "ontem (16/12)" ou "há 5 dias (12/12)"; mostra o ano só quando é de outro ano. */
export function describeAge(date, today) {
  const [y, m, d] = date.split("-");
  const short = y === today.slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${y}`;
  const n = Math.max(0, daysBetween(date, today)); // relógio adiantado: vale como hoje
  if (n === 0) return `hoje (${short})`;
  if (n === 1) return `ontem (${short})`;
  return `há ${n} dias (${short})`;
}

/** Situação da cópia diária feita pelo app (a data é a da cópia mais nova, ou null). */
export function dailyBackupStatus(lastDate, today) {
  if (!lastDate) return { level: "warn", text: "Nenhuma cópia diária ainda." };
  const late = daysBetween(lastDate, today) > DAILY_WARN_AFTER_DAYS;
  return { level: late ? "warn" : "ok", text: `Última cópia diária: ${describeAge(lastDate, today)}` };
}

/** Situação do último JSON exportado neste aparelho (instante em ms, ou null). */
export function exportStatus(lastExportMs, now = new Date()) {
  if (!lastExportMs) return { level: "warn", text: "Nenhum backup exportado neste aparelho ainda." };
  const today = todayStr(now);
  const last = todayStr(new Date(lastExportMs)); // dia de Brasília, não o de UTC
  const late = daysBetween(last, today) >= EXPORT_WARN_AFTER_DAYS;
  return { level: late ? "warn" : "ok", text: `Último backup exportado: ${describeAge(last, today)}` };
}
