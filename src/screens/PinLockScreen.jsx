import React, { useState } from "react";
import { Sun, Moon, ShieldCheck } from "lucide-react";
import { BORDER, BORDER_SOFT, COUPLE, INK, MUTED, PAPER_TINT, SURFACE, SURFACE_TINT, THEMES } from "../theme";
import { Btn } from "../components/ui";
import { savePin } from "../lib/prefs";

export default function PinLockScreen({ onUnlock, savedPin, setSavedPin, theme, toggleTheme }) {
  const [enteredPin, setEnteredPin] = useState(""); const [error, setError] = useState(false);
  const [isSettingUp, setIsSettingUp] = useState(false); const [confirmPin, setConfirmPin] = useState("");
  const handleSubmit = (e) => {
    e.preventDefault();
    if (isSettingUp) {
      if (!confirmPin) { if (enteredPin.length < 4) { setError(true); return; } setConfirmPin(enteredPin); setEnteredPin(""); setError(false); }
      else { if (enteredPin === confirmPin) { savePin(enteredPin).then(() => { setSavedPin(enteredPin); onUnlock(); }); } else { setError(true); setEnteredPin(""); setConfirmPin(""); } }
    } else { if (enteredPin === (savedPin || "0403")) { onUnlock(); } else { setError(true); setEnteredPin(""); } }
  };
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-6 transition-colors duration-300 relative overflow-hidden" style={{ ...THEMES[theme], backgroundColor: PAPER_TINT, color: INK, fontFamily: "'Inter', sans-serif" }}>
      <div className="absolute top-6 right-6 z-20"><button onClick={toggleTheme} className="w-12 h-12 rounded-full flex items-center justify-center border shrink-0 bg-transparent cursor-pointer hover:scale-105 transition-all shadow-md" style={{ borderColor: BORDER_SOFT, color: MUTED, backgroundColor: SURFACE }}>{theme === "light" ? <Moon size={22} /> : <Sun size={22} />}</button></div>
      <div className="w-full max-w-md p-8 sm:p-10 rounded-3xl shadow-2xl border backdrop-blur-xl flex flex-col items-center animate-in zoom-in-95 duration-500 z-10" style={{ backgroundColor: SURFACE_TINT, borderColor: BORDER }}>
        <div className="w-20 h-20 rounded-3xl flex items-center justify-center mb-6 shadow-xl text-white animate-bounce-subtle" style={{ background: "var(--c-couple-grad)" }}><ShieldCheck size={40} /></div>
        <span className="text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full mb-2" style={{ backgroundColor: `${COUPLE}15`, color: COUPLE }}>Segurança Profissional</span>
        <h1 style={{ fontFamily: "'Source Serif 4', serif" }} className="text-3xl font-black mb-2 text-center">{isSettingUp ? (confirmPin ? "Confirme o novo PIN" : "Criar novo PIN") : "Fluxo do Casal"}</h1>
        <p className="text-xs text-center mb-8 font-medium leading-relaxed max-w-xs" style={{ color: MUTED }}>{isSettingUp ? (confirmPin ? "Digite o PIN novamente para confirmar a alteração." : "Digite uma nova senha numérica de 4 dígitos.") : "Insira seu PIN de segurança para acessar o painel financeiro compartilhado (Padrão: 0403)."}</p>
        <form onSubmit={handleSubmit} className="w-full flex flex-col items-center gap-5">
          <input type="password" inputMode="numeric" pattern="[0-9]*" maxLength={6} autoFocus className={`w-full text-center text-4xl font-black tracking-[0.5em] py-4 rounded-2xl border-2 transition-all shadow-inner focus:outline-none ${error ? "border-red-500 bg-red-50 text-red-500 animate-shake" : ""}`} style={{ borderColor: error ? "#EF4444" : COUPLE, backgroundColor: SURFACE, color: INK }} value={enteredPin} onChange={(e) => { setEnteredPin(e.target.value.replace(/\D/g, "")); setError(false); }} placeholder="••••" />
          {error && <p className="text-xs font-bold text-red-500 text-center animate-pulse">PIN incorreto. Tente novamente.</p>}
          <Btn type="submit" variant="couple" className="w-full justify-center py-4 text-base font-bold shadow-xl tracking-wide">DESBLOQUEAR PAINEL</Btn>
        </form>
        {!isSettingUp && <button onClick={() => { setIsSettingUp(true); setEnteredPin(""); setError(false); setConfirmPin(""); }} className="text-xs underline font-semibold mt-6 cursor-pointer hover:opacity-80 transition-opacity" style={{ color: MUTED }}>Alterar PIN de segurança</button>}
      </div>
    </div>
  );
}
