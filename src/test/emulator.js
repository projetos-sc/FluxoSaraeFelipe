// Apoio dos testes que rodam contra o emulador do Firestore (nada aqui toca a nuvem de verdade).
import { initializeApp, deleteApp } from "firebase/app";
import { getFirestore, connectFirestoreEmulator, terminate } from "firebase/firestore";

const HOST = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const [HOSTNAME, PORT] = HOST.split(":");
export const emulatorUrl = `http://${HOST}`;
export const PROJECT = "demo-fluxo";

export const OPEN_RULES = "rules_version = \'2\'; service cloud.firestore { match /databases/{d}/documents { match /{x=**} { allow read, write: if true; } } }";

export async function setRules(content, project = PROJECT) {
  const res = await fetch(`${emulatorUrl}/emulator/v1/projects/${project}:securityRules`, {
    method: "PUT",
    body: JSON.stringify({ rules: { files: [{ name: "firestore.rules", content }] } }),
  });
  if (!res.ok) throw new Error("Não consegui carregar as regras no emulador: " + (await res.text()));
}

export async function clearData(project = PROJECT) {
  const res = await fetch(`${emulatorUrl}/emulator/v1/projects/${project}/databases/(default)/documents`, { method: "DELETE" });
  if (!res.ok) throw new Error("Não consegui limpar o emulador");
}

/** Abre um Firestore (SDK modular, o mesmo do app) ligado ao emulador. */
export function openDb(project = PROJECT) {
  const app = initializeApp({ projectId: project, apiKey: "demo" }, "t" + Math.random().toString(36).slice(2));
  const db = getFirestore(app);
  connectFirestoreEmulator(db, HOSTNAME, Number(PORT));
  return { db, close: async () => { await terminate(db); await deleteApp(app); } };
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
/** Token sem assinatura: o emulador aceita e usa as declarações (e-mail, uid) nas regras. */
export const fakeJwt = (claims) => `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: claims.uid, user_id: claims.uid, firebase: { sign_in_provider: "google.com" }, ...claims })}.`;
