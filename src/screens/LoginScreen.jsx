import React from "react";
import { Sun, Moon, Lock } from "lucide-react";
import { BORDER, BORDER_SOFT, COUPLE, INK, MUTED, PAPER_TINT, SURFACE, SURFACE_TINT, THEMES, EXPENSE } from "../theme";
import { Btn } from "../components/ui";

const COPY = {
  signedOut: { badge: "Acesso restrito", text: "Entre com a sua conta Google para abrir o painel financeiro do casal." },
  signingIn: { badge: "Acesso restrito", text: "Entre com a sua conta Google para abrir o painel financeiro do casal." },
  checking: { badge: "Acesso restrito", text: "Verificando acesso…" },
  denied: { badge: "Sem acesso", text: "Esta conta não tem acesso a este painel." },
  error: { badge: "Sem conexão", text: "Não foi possível carregar seus dados. Verifique a conexão." },
};

export default function LoginScreen({ status, email, error, onSignIn, onSignOut, onRetry, theme, toggleTheme }) {
  const copy = COPY[status] || COPY.signedOut;
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-6 transition-colors duration-300 relative overflow-hidden" style={{ ...THEMES[theme], backgroundColor: PAPER_TINT, color: INK, fontFamily: "'Inter', sans-serif" }}>
      <div className="absolute top-6 right-6 z-20">
        <button onClick={toggleTheme} aria-label="Alternar tema claro e escuro" className="w-12 h-12 rounded-full flex items-center justify-center border shrink-0 bg-transparent cursor-pointer hover:scale-105 transition-all shadow-md" style={{ borderColor: BORDER_SOFT, color: MUTED, backgroundColor: SURFACE }}>{theme === "light" ? <Moon size={22} /> : <Sun size={22} />}</button>
      </div>
      <div className="w-full max-w-md p-8 sm:p-10 rounded-3xl shadow-2xl border backdrop-blur-xl flex flex-col items-center animate-in zoom-in-95 duration-500 z-10" style={{ backgroundColor: SURFACE_TINT, borderColor: BORDER }}>
        <div className="w-20 h-20 rounded-3xl flex items-center justify-center mb-6 shadow-xl text-white animate-bounce-subtle" style={{ background: "var(--c-couple-grad)" }}><Lock size={36} /></div>
        <span className="text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full mb-2" style={{ backgroundColor: `${COUPLE}15`, color: COUPLE }}>{copy.badge}</span>
        <h1 style={{ fontFamily: "'Source Serif 4', serif" }} className="text-3xl font-black mb-2 text-center">Fluxo do Casal</h1>
        <p className="text-sm text-center mb-6 font-medium leading-relaxed max-w-xs" style={{ color: MUTED }}>{copy.text}</p>
        {status === "denied" && email && <p className="text-xs font-bold text-center mb-6 break-all" style={{ color: INK }}>{email}</p>}
        {status === "signedOut" && error && <p role="alert" className="text-xs font-bold text-center mb-4" style={{ color: EXPENSE }}>{error}</p>}
        <div className="w-full flex flex-col items-center gap-3">
          {(status === "signedOut" || status === "signingIn") && (
            <Btn variant="couple" onClick={onSignIn} disabled={status === "signingIn"} className="w-full justify-center py-4 text-base font-bold shadow-xl tracking-wide">{status === "signingIn" ? "Entrando…" : "Entrar com Google"}</Btn>
          )}
          {status === "denied" && <Btn variant="couple" onClick={onSignOut} className="w-full justify-center py-4 text-base font-bold">Trocar de conta</Btn>}
          {status === "error" && (
            <>
              <Btn variant="couple" onClick={onRetry} className="w-full justify-center py-4 text-base font-bold">Tentar de novo</Btn>
              <Btn variant="ghost" onClick={onSignOut} className="w-full justify-center">Sair</Btn>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
