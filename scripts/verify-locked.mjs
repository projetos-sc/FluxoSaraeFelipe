// Confere se qualquer pessoa consegue ler os dados do casal.
// Faz o que um desconhecido faria: entra como usuário ANÔNIMO e tenta ler o documento.
// Não imprime nenhum dado, só o veredito.
//   TRAVADO (saída 0): o login anônimo está desligado ou as regras negaram a leitura.
//   ABERTO  (saída 1): um desconhecido consegue ler os dados.
//   Outro erro (saída 2): imprime a causa.
import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import { getFirestore, doc, getDoc } from "firebase/firestore";
import { firebaseConfig } from "../src/lib/firebaseConfig.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const ref = doc(db, "artifacts", "fluxo-casal-producao", "public", "data", "finances", "shared_state");

const BLOCKED_AUTH = ["auth/admin-restricted-operation", "auth/operation-not-allowed"];
const DENIED = ["permission-denied", "firestore/permission-denied"];

let code = 2;
try {
  await signInAnonymously(auth);
  await getDoc(ref);
  console.log("ABERTO: qualquer pessoa consegue ler");
  code = 1;
} catch (e) {
  const c = e && e.code;
  if (BLOCKED_AUTH.includes(c)) { console.log("TRAVADO (login anônimo desligado)"); code = 0; }
  else if (DENIED.includes(c)) { console.log("TRAVADO (regras negaram a leitura)"); code = 0; }
  else { console.log("Não foi possível verificar:", c || (e && e.message)); code = 2; }
}
process.exit(code);
