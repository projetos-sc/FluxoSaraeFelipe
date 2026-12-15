import React, { useState } from "react";
import { X } from "lucide-react";
import { fmtCurrency } from "../lib/format";
import { ALERT_BORDER, BORDER, BORDER_SOFT, COUPLE, EXPENSE, INCOME, INK, MUTED, MUTED_PANEL, PANEL_TINT, PAPER, SURFACE, SURFACE_TINT } from "../theme";
import { inputCls, inputStyle } from "../theme";

export function Money({ value, tone }) {
  const color = tone === "income" ? INCOME : tone === "expense" ? EXPENSE : INK;
  return <span className="money-value" style={{ fontFamily: "'Source Serif 4', serif", color, fontVariantNumeric: "tabular-nums" }}>{fmtCurrency(value)}</span>;
}

export function SectionTitle({ children, subtitle }) {
  return (
    <div className="mb-4">
      <h2 style={{ fontFamily: "'Source Serif 4', serif", backgroundImage: "var(--c-couple-grad)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text", color: "transparent", display: "inline-block" }} className="text-xl font-semibold tracking-tight">{children}</h2>
      {subtitle && <p className="text-sm mt-0.5" style={{ color: MUTED }}>{subtitle}</p>}
    </div>
  );
}

export function Card({ children, className = "", style = {}, onClick, ...rest }) {
  const interactive = typeof onClick === "function";
  const keyProps = interactive ? {
    role: "button",
    tabIndex: 0,
    onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(e); } },
  } : {};
  return <div onClick={onClick} {...keyProps} {...rest} className={`border rounded-2xl shadow-sm backdrop-blur-sm transition-all duration-200 hover:shadow-md ${className}`} style={{ borderColor: BORDER, backgroundColor: SURFACE_TINT, ...style }}>{children}</div>;
}

export function Btn({ children, onClick, variant = "primary", type = "button", className = "", disabled }) {
  const base = "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-40 shadow-sm active:scale-95 cursor-pointer";
  const styles = {
    primary: { backgroundColor: INK, color: PAPER },
    couple: { background: "var(--c-couple-grad)", color: "#fff", border: "none", boxShadow: "0 4px 14px rgba(107, 63, 202, 0.3)" },
    ghost: { backgroundColor: "transparent", color: INK, border: `1px solid ${BORDER_SOFT}`, shadow: "none" },
    danger: { backgroundColor: "transparent", color: EXPENSE, border: `1px solid ${ALERT_BORDER}`, shadow: "none" },
  };
  return <button type={type} onClick={onClick} disabled={disabled} className={`${base} ${className}`} style={styles[variant]}>{children}</button>;
}

export function Field({ label, children }) {
  return (
    <label className="block text-sm mb-4">
      <span className="block mb-1.5 font-semibold text-xs uppercase tracking-wider" style={{ color: MUTED }}>{label}</span>
      {children}
    </label>
  );
}


export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-md animate-in fade-in duration-300">
      <div className={`bg-white w-full ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"} rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto shadow-2xl animate-in slide-in-from-bottom-6 sm:slide-in-from-bottom-0 sm:zoom-in-95`} style={{ backgroundColor: PANEL_TINT, border: `1px solid ${BORDER}` }}>
        <div className="flex items-center justify-between px-6 py-4 sticky top-0 backdrop-blur-md" style={{ borderBottom: `1px solid ${BORDER}`, backgroundColor: `${PANEL_TINT}F0`, zIndex: 10 }}>
          <h3 style={{ fontFamily: "'Source Serif 4', serif", backgroundImage: "var(--c-couple-grad)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text", color: "transparent" }} className="text-xl font-bold">{title}</h3>
          <button aria-label="Fechar" onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer hover:scale-105 transition-transform shadow-sm" style={{ border: `1px solid ${BORDER_SOFT}`, color: INK, backgroundColor: SURFACE }}><X size={18} /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm mb-6 leading-relaxed" style={{ color: INK }}>{message}</p>
      <div className="flex gap-3"><Btn variant="ghost" className="flex-1 justify-center py-3" onClick={onClose}>Cancelar</Btn><Btn variant="danger" className="flex-1 justify-center py-3" onClick={onConfirm}>Excluir</Btn></div>
    </Modal>
  );
}

export function EmptyState({ icon: Icon, title, hint }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4 shadow-sm" style={{ backgroundColor: PANEL_TINT }}><Icon size={28} style={{ color: COUPLE }} /></div>
      <p className="font-semibold text-base" style={{ color: INK }}>{title}</p>
      {hint && <p className="text-sm mt-1.5 max-w-xs mx-auto leading-relaxed" style={{ color: MUTED }}>{hint}</p>}
    </div>
  );
}

export function ProfileBadge({ name, size = "sm", color }) {
  const initials = (name || "?").slice(0, 1).toUpperCase();
  const dim = size === "sm" ? 26 : 36;
  return <span className="inline-flex items-center justify-center rounded-full font-bold shrink-0 shadow-sm" style={{ width: dim, height: dim, backgroundColor: color || MUTED_PANEL, color: "#fff", fontSize: dim * 0.42, border: `2px solid ${SURFACE}` }} title={name}>{initials}</span>;
}

export function Dot({ color }) { return <span className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle shadow-sm" style={{ backgroundColor: color }} />; }

export function PromptDialog({ title, label, initialValue = "", onConfirm, onClose }) {
  const [value, setValue] = useState(String(initialValue));
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onConfirm(value); }}>
        <Field label={label}>
          <input className={inputCls} style={inputStyle} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
        </Field>
        <div className="flex gap-3">
          <Btn variant="ghost" className="flex-1 justify-center py-3" onClick={onClose}>Cancelar</Btn>
          <Btn type="submit" variant="couple" className="flex-1 justify-center py-3">Confirmar</Btn>
        </div>
      </form>
    </Modal>
  );
}
