import React from "react";
import { BORDER_SOFT, INK, SURFACE, profileColor } from "../theme";

const initialOf = (name) => (String(name || "?").trim().charAt(0) || "?").toUpperCase();

// Seletor de perfil sempre à vista, numa faixa só (celular e menu lateral): Juntos + cada
// perfil, com a cor de cada um.
// Os inativos viram círculos com a inicial (como os avatares do menu); só o ativo mostra o nome.
export default function ProfileSwitcher({ data, value, onChange }) {
  const options = [{ key: "all", name: "Juntos", color: "var(--c-couple)", fill: "var(--c-couple-grad)" }]
    .concat((data.profiles || []).map((p) => ({ key: p.key, name: p.name, color: profileColor(data, p.key), fill: profileColor(data, p.key) })));
  return (
    <div
      role="radiogroup"
      aria-label="Perfil"
      className="flex items-center gap-1 p-1 rounded-2xl border shadow-sm"
      style={{ borderColor: BORDER_SOFT, backgroundColor: SURFACE }}
    >
      {options.map((o) => {
        const active = value === o.key;
        return (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={o.name}
            title={o.name}
            onClick={() => onChange(o.key)}
            className={"min-h-[40px] rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center justify-center min-w-0 " + (active ? "flex-1 px-3" : "w-10 shrink-0 px-0")}
            style={active ? { background: o.fill, color: "#fff" } : { color: INK, backgroundColor: "transparent" }}
          >
            {active ? (
              <span className="truncate">{o.name}</span>
            ) : (
              <span aria-hidden="true" className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white" style={{ background: o.fill }}>
                {initialOf(o.name)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
