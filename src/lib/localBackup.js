export const LOCAL_GOOD_BACKUP_KEY = "fluxo-casal-last-good-v1";
export const LOCAL_PREVIOUS_BACKUP_KEY = "fluxo-casal-previous-good-v1";
export const PERSISTENCE_DATA_KEYS = ["transactions", "cards", "cardPurchases", "statementPayments", "investments", "goals", "netWorthHistory"];

export function clonePersistedData(value) {
  try {
    return JSON.parse(JSON.stringify(value));
  } catch (e) {
    return value;
  }
}

export function hasMeaningfulUserData(value) {
  if (!value || typeof value !== "object") return false;
  if (PERSISTENCE_DATA_KEYS.some((key) => Array.isArray(value[key]) && value[key].length > 0)) return true;
  return Object.values(value.initialBalances || {}).some((amount) => Number(amount) !== 0);
}

export function readLocalBackup(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return hasMeaningfulUserData(parsed) ? parsed : null;
  } catch (e) {
    return null;
  }
}

export function writeLocalBackup(key, value) {
  if (!hasMeaningfulUserData(value)) return;
  try {
    localStorage.setItem(key, JSON.stringify(clonePersistedData(value)));
  } catch (e) {
    console.warn("Não foi possível atualizar o backup local:", e);
  }
}

// Apaga as cópias locais dos dados financeiros (ao sair ou trocar de conta neste aparelho).
export function clearLocalBackups() {
  try {
    localStorage.removeItem(LOCAL_GOOD_BACKUP_KEY);
    localStorage.removeItem(LOCAL_PREVIOUS_BACKUP_KEY);
  } catch (e) {}
}
