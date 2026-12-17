export const LAST_EXPORT_KEY = "fluxo-casal-last-export";
// Só markExported grava esta chave: LAST_EXPORT_KEY também guarda a 1ª abertura (início da contagem do lembrete).
export const LAST_EXPORTED_KEY = "fluxo-casal-last-exported";
export const LAST_REMINDED_KEY = "fluxo-casal-last-export-reminded";
const DAY = 24 * 60 * 60 * 1000;
const REMIND_AFTER_DAYS = 7;

const read = (k) => { try { const v = localStorage.getItem(k); return v ? Number(v) : null; } catch (e) { return null; } };
const write = (k, now) => { try { localStorage.setItem(k, String(now.getTime())); } catch (e) {} };

/** Chame ao exportar o JSON. */
export function markExported(now = new Date()) { write(LAST_EXPORT_KEY, now); write(LAST_EXPORTED_KEY, now); }

/** Instante (ms) da última exportação feita neste aparelho, ou null se nunca exportou. */
export function lastExportedAt() { return read(LAST_EXPORTED_KEY); }

/** Chame quando o aviso for mostrado (ele só volta no dia seguinte). */
export function markReminded(now = new Date()) { write(LAST_REMINDED_KEY, now); }

/**
 * true quando passaram 7 dias ou mais sem exportar e hoje ainda não foi avisado.
 * Na primeira vez só começa a contar a partir de agora.
 */
export function shouldRemindExport(now = new Date()) {
  const lastExport = read(LAST_EXPORT_KEY);
  if (lastExport === null) { write(LAST_EXPORT_KEY, now); return false; }
  if (now.getTime() - lastExport < REMIND_AFTER_DAYS * DAY) return false;
  const lastReminded = read(LAST_REMINDED_KEY);
  return lastReminded === null || now.getTime() - lastReminded >= DAY;
}
