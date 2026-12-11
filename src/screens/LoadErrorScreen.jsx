import React from "react";
import { WifiOff } from "lucide-react";
import { COUPLE, INK, MUTED, PAPER } from "../theme";
import { Btn } from "../components/ui";

export default function LoadErrorScreen({ onRetry, onSignOut }) {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-6 gap-4" style={{ backgroundColor: PAPER, color: INK, fontFamily: "'Inter', sans-serif" }}>
      <WifiOff size={40} style={{ color: COUPLE }} />
      <h1 style={{ fontFamily: "'Source Serif 4', serif" }} className="text-2xl font-black text-center">Fluxo do Casal</h1>
      <p role="alert" className="text-sm text-center max-w-xs" style={{ color: MUTED }}>Não foi possível carregar seus dados. Verifique a conexão. Nada foi alterado na nuvem.</p>
      <div className="flex flex-col gap-3 w-full max-w-xs">
        <Btn variant="couple" onClick={onRetry} className="w-full justify-center py-3">Tentar de novo</Btn>
        <Btn variant="ghost" onClick={onSignOut} className="w-full justify-center">Sair</Btn>
      </div>
    </div>
  );
}
