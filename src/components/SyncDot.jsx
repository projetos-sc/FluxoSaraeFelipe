import React from "react";
import { EXPENSE, INCOME } from "../theme";

const STATES = {
  synced: { label: "Nuvem sincronizada", state: "ok", color: INCOME },
  saving: { label: "Sincronizando…", state: "busy", color: "#B45309" },
  connecting: { label: "Conectando…", state: "busy", color: "#B45309" },
  error: { label: "Erro de conexão", state: "error", color: EXPENSE },
};

// Pontinho do status da nuvem: verde sincronizada, âmbar em andamento, vermelho com erro.
export default function SyncDot({ status }) {
  const s = STATES[status] || STATES.synced;
  return (
    <span
      role="status"
      aria-label={s.label}
      title={s.label}
      data-state={s.state}
      className={"inline-block w-2.5 h-2.5 rounded-full shrink-0" + (s.state === "busy" ? " animate-pulse" : "")}
      style={{ backgroundColor: s.color }}
    />
  );
}
