import { useState } from "react";
import { signInWithGoogle } from "../lib/auth";
import { BORDER, INK, MUTED, PAPER, SURFACE } from "../theme";

export default function LoginScreen({ deniedEmail = null, onSignOut }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async () => {
    setBusy(true); setError("");
    try { await signInWithGoogle(); }
    catch (err) {
      if (err?.code !== "auth/popup-closed-by-user" && err?.code !== "auth/cancelled-popup-request") {
        setError("Não foi possível entrar com o Google. Tente novamente.");
      }
    } finally { setBusy(false); }
  };

  return (
    <div style={{ minHeight: "100vh", background: PAPER, color: INK, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ background: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 16, padding: 32, maxWidth: 380, width: "100%", textAlign: "center" }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Fluxo do casal</h1>
        {deniedEmail ? (
          <>
            <p role="alert" style={{ color: MUTED, marginBottom: 16 }}>
              A conta <strong>{deniedEmail}</strong> não tem acesso a este app. Entre com uma das contas autorizadas.
            </p>
            <button onClick={onSignOut} style={{ padding: "10px 16px", borderRadius: 10, border: `1px solid ${BORDER}`, background: "transparent", color: INK, cursor: "pointer" }}>Trocar de conta</button>
          </>
        ) : (
          <>
            <p style={{ color: MUTED, marginBottom: 20 }}>Entre com sua conta Google para acessar.</p>
            <button onClick={handleLogin} disabled={busy} style={{ padding: "12px 20px", borderRadius: 10, border: `1px solid ${BORDER}`, background: "#fff", color: "#111", fontWeight: 600, cursor: busy ? "wait" : "pointer", width: "100%" }}>
              {busy ? "Entrando…" : "Entrar com Google"}
            </button>
            {error && <p role="alert" style={{ color: "#B91C1C", marginTop: 12, fontSize: 14 }}>{error}</p>}
          </>
        )}
      </div>
    </div>
  );
}
