import {
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { auth as defaultAuth, googleProvider } from "./firebase";

const REDIRECT_CODES = [
  "auth/popup-blocked",
  "auth/operation-not-supported-in-this-environment",
];
const CANCEL_CODES = ["auth/popup-closed-by-user", "auth/cancelled-popup-request"];

/** O Firestore negou a leitura/escrita (conta sem acesso ou regras fechadas). */
export function isPermissionDenied(error) {
  const code = error && typeof error === "object" ? error.code : undefined;
  return code === "permission-denied" || code === "firestore/permission-denied";
}

/**
 * Entra com a conta Google. Tenta a janela (popup); se o navegador a bloquear,
 * cai para o redirecionamento. Devolve "signed-in", "redirecting" ou "cancelled".
 */
export async function signInWithGoogle({
  auth = defaultAuth,
  provider = googleProvider,
  popup = signInWithPopup,
  redirect = signInWithRedirect,
} = {}) {
  try {
    await popup(auth, provider);
    return "signed-in";
  } catch (error) {
    const code = error && error.code;
    if (REDIRECT_CODES.includes(code)) {
      await redirect(auth, provider);
      return "redirecting";
    }
    if (CANCEL_CODES.includes(code)) return "cancelled";
    throw error;
  }
}

export async function signOutUser({ auth = defaultAuth, signOut = firebaseSignOut } = {}) {
  await signOut(auth);
}
