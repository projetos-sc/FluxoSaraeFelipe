export const THEME_KEY = "fluxo-casal-theme";
const PIN_KEY = "fluxo-casal-pin"; // só para limpar o PIN de versões antigas

export async function loadTheme() {
  try { const res = localStorage.getItem(THEME_KEY); if (res) return res; } catch (e) {}
  return typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export async function saveTheme(theme) {
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
}

// Remove o PIN de versões antigas do app (o acesso agora é por login Google).
export function clearLegacyPin() {
  try { localStorage.removeItem(PIN_KEY); } catch (e) {}
}
