import React, { useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { latestDailyBackupDate } from "../lib/restore";
import { dailyBackupStatus, exportStatus } from "../lib/backupStatus";
import { lastExportedAt } from "../lib/exportReminder";
import { todayStr } from "../lib/dates";

const MUTED = "var(--c-muted, #6E6E63)";
const INCOME = "var(--c-income, #2F6B4C)";
const EXPENSE = "var(--c-expense, #9C3A27)";

function Row({ testId, level, children }) {
  const warn = level === "warn";
  const color = level === "ok" ? INCOME : warn ? EXPENSE : MUTED;
  const Icon = level === "ok" ? CheckCircle2 : warn ? AlertTriangle : Loader2;
  return (
    <div data-testid={testId} data-level={level} className="flex items-start gap-2 text-sm" style={{ color }}>
      <Icon size={16} className={"mt-0.5 shrink-0" + (level === "loading" ? " animate-spin" : "")} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

/**
 * Situação dos backups, só leitura: última cópia diária (lida da nuvem) e último JSON exportado neste aparelho.
 * `exportTick` muda quando o usuário exporta, para a linha do JSON se atualizar.
 */
export default function BackupStatus({ db, appId, exportTick = 0 }) {
  const [daily, setDaily] = useState({ state: "loading" });

  useEffect(() => {
    if (!db) { setDaily({ state: "offline" }); return undefined; }
    let alive = true;
    latestDailyBackupDate({ db, appId })
      .then((date) => { if (alive) setDaily({ state: "done", date }); })
      .catch(() => { if (alive) setDaily({ state: "error" }); });
    return () => { alive = false; };
  }, [db, appId]);

  const exp = exportStatus(lastExportedAt(), new Date()); // relê a cada render; exportTick força o render após exportar
  void exportTick;
  let dailyRow;
  if (daily.state === "loading") dailyRow = <Row testId="backup-status-daily" level="loading">Verificando a cópia diária…</Row>;
  else if (daily.state === "offline") dailyRow = <Row testId="backup-status-daily" level="loading">Sem conexão com a nuvem para verificar a cópia diária.</Row>;
  else if (daily.state === "error") dailyRow = <Row testId="backup-status-daily" level="warn">Não foi possível verificar as cópias diárias.</Row>;
  else { const s = dailyBackupStatus(daily.date, todayStr()); dailyRow = <Row testId="backup-status-daily" level={s.level}>{s.text}</Row>; }

  return (
    <div className="mb-4 space-y-2" aria-label="Situação dos backups">
      {dailyRow}
      <Row testId="backup-status-export" level={exp.level}>{exp.text}</Row>
      <p className="text-xs" style={{ color: MUTED }}>
        A cópia semanal fora do Firebase vem da rotina do repositório privado de backups; o app não consegue conferir essa.
      </p>
    </div>
  );
}
