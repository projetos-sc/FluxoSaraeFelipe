import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, terminate, clearIndexedDbPersistence,
} from "firebase/firestore";

export const firebaseConfig = {
  apiKey: "AIzaSyAvdngV2HMKdAIUmK1f9IF0gm4uEXPdd44", 
  authDomain: "fluxo-de-caixa-59dd1.firebaseapp.com",
  projectId: "fluxo-de-caixa-59dd1",
  storageBucket: "fluxo-de-caixa-59dd1.appspot.com",
  messagingSenderId: "367352854109",
  appId: "1:367352854109:web:a6273752e5a7ea891c305e"
};

let app;
export let auth, db;
export let persistentCache = false;
try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  try {
    // Cache local persistente (vários abas): o app abre com os últimos dados e as gravações esperam a rede.
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
    persistentCache = true;
  } catch (cacheError) {
    console.warn("Cache local persistente indisponível; usando o simples:", cacheError);
    db = getFirestore(app);
  }
} catch (error) {
  console.error("Erro ao inicializar Firebase:", error);
}

export const appId = "fluxo-casal-producao";
export const LEGACY_APP_IDS = [
  "fluxo-casal-compartilhado-oficial",
  "fluxo-casal-compartilhado-oficial-2026",
];

// Ao sair da conta o cache do Firestore neste aparelho também é apagado (como as cópias locais).
// Encerra o Firestore, então quem chama deve recarregar a página quando isto devolver true.
export async function clearFirestoreCache() {
  if (!db || !persistentCache) return false;
  try {
    await terminate(db);
  } catch (e) {
    console.warn("Não foi possível encerrar o Firestore:", e);
    return false;
  }
  // Depois de encerrar, o Firestore não serve mais para nada: a página precisa recarregar mesmo que
  // apagar o cache falhe (por exemplo, com outra aba aberta). O cache então é limpo na próxima saída.
  try {
    await clearIndexedDbPersistence(db);
  } catch (e) {
    console.warn("Não foi possível apagar o cache local do Firestore:", e);
  }
  return true;
}
