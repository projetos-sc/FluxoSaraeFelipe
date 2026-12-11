export const THEME_KEY = "fluxo-casal-theme";
export const PIN_KEY = "fluxo-casal-pin";

export async function loadTheme() {
  try { const res = localStorage.getItem(THEME_KEY); if (res) return res; } catch (e) {}
  return typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export async function loadPin() {
  try {
    let p = localStorage.getItem(PIN_KEY);
    if (!p) { p = "0403"; localStorage.setItem(PIN_KEY, p); }
    return p;
  } catch (e) { return "0403"; }
}

export async function savePin(pin) {
  try { localStorage.setItem(PIN_KEY, pin); } catch (e) {}
}

export async function saveTheme(theme) {
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
}

// Remove o PIN de versões antigas do app (o acesso agora é por login Google).
export function clearLegacyPin() {
  try { localStorage.removeItem(PIN_KEY); } catch (e) {}
}
