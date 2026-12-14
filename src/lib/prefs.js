export const THEME_KEY = "fluxo-casal-theme";

export async function loadTheme() {
  try { const res = localStorage.getItem(THEME_KEY); if (res) return res; } catch (e) {}
  return typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export async function saveTheme(theme) {
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
}

export const HIDE_VALUES_KEY = "fluxo-casal-hide-values";

// "Olhinho": esconde os valores em dinheiro neste aparelho (a escolha fica guardada aqui, não na nuvem).
export function loadHideValues() {
  try { return localStorage.getItem(HIDE_VALUES_KEY) === "1"; } catch (e) { return false; }
}

export function saveHideValues(hidden) {
  try { localStorage.setItem(HIDE_VALUES_KEY, hidden ? "1" : "0"); } catch (e) {}
}

export const PROFILE_KEY = "fluxo-casal-profile";

// Perfil que o aparelho abre (Juntos = "all"): fica guardado só aqui, nunca na nuvem.
export function loadProfileFilter() {
  try {
    const value = localStorage.getItem(PROFILE_KEY);
    return /^(all|p[0-9]+)$/.test(value || "") ? value : "all";
  } catch (e) { return "all"; }
}

export function saveProfileFilter(key) {
  try { localStorage.setItem(PROFILE_KEY, key); } catch (e) {}
}
