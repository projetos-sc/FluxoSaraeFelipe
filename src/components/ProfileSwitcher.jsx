import React from "react";
import { BORDER_SOFT, INK, SURFACE, profileColor } from "../theme";

// Seletor de perfil sempre à vista: Juntos + cada perfil, com a cor de cada um.
export default function ProfileSwitcher({ data, value, onChange, vertical = false }) {
  const options = [{ key: "all", name: "Juntos", color: "var(--c-couple)", fill: "var(--c-couple-grad)" }]
    .concat((data.profiles || []).map((p) => ({ key: p.key, name: p.name, color: profileColor(data, p.key), fill: profileColor(data, p.key) })));
  return (
    <div
      role="radiogroup"
      aria-label="Perfil"
      className={(vertical ? "flex flex-col" : "flex items-center") + " gap-1 p-1 rounded-2xl border shadow-sm"}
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
            onClick={() => onChange(o.key)}
            className={"min-h-[40px] px-3 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 " + (vertical ? "justify-start" : "flex-1 justify-center min-w-0")}
            style={active ? { background: o.fill, color: "#fff" } : { color: INK, backgroundColor: "transparent" }}
          >
            {!active && <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ background: o.fill }} />}
            <span className="truncate">{o.name}</span>
          </button>
        );
      })}
    </div>
  );
}
