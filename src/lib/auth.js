import { GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut } from "firebase/auth";
import { auth } from "./firebase";

const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

// Popup funciona na maioria dos navegadores; em celulares/PWA que bloqueiam popup, cai para redirect.
export async function signInWithGoogle() {
  if (!auth) throw new Error("Firebase indisponível");
  try {
    return await signInWithPopup(auth, provider);
  } catch (err) {
    if (err?.code === "auth/popup-blocked" || err?.code === "auth/operation-not-supported-in-this-environment") {
      return signInWithRedirect(auth, provider);
    }
    throw err;
  }
}

export function signOutUser() {
  return auth ? signOut(auth) : Promise.resolve();
}
