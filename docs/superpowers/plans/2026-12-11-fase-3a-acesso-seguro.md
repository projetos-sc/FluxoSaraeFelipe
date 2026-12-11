# Fase 3A — Acesso seguro Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Só o casal (duas contas Google) consegue abrir o app e ler ou gravar os dados, e o PIN deixa de existir.

**Architecture:** Login com Google no lugar do login anônimo; o app só carrega e grava depois de autenticado e **para tudo** se o Firestore responder `permission-denied`. A trava de verdade são as regras do Firestore (arquivo `firestore.rules` com marcadores no lugar dos e-mails, colado pelo casal no console); o app não conhece os e-mails. O formato e o caminho dos dados **não mudam** nesta etapa.

**Tech Stack:** React 18, Firebase 10.8 (Auth + Firestore, sem atualizar), Vitest 2 + @testing-library/react.

**Spec:** `docs/superpowers/specs/2026-12-10-plano-melhorias-design.md` (itens 1 e 2 da fase 3; a fase 3 foi dividida em 3A acesso seguro, 3B armazenamento por item com centavos e 3C backups e Firebase novo).

## Global Constraints

- **Os e-mails do casal nunca entram no repositório** (ele é público): nem em código, nem em testes, nem em docs, nem em mensagens de commit ou PR. O arquivo de regras usa exatamente os marcadores `__EMAIL_FELIPE__` e `__EMAIL_SARA__`.
- Base: esta branch parte da branch da fase 1 (`claude/fase-1-base-segura-179691863825117`, PR `projetos-sc/FluxoSaraeFelipe#5`), independente da fase 2. Nunca commitar na `main` (o push na `main` publica o site).
- Caminho e formato dos dados no Firestore **intocados** (`artifacts/<appId>/public/data/finances/shared_state` e o backup). Nenhuma chamada nova de `setDoc`, `getDoc`, `onSnapshot` em `src/` além das que já existem: `git grep -h "setDoc(\|getDoc(\|onSnapshot(\|shared_state" -- src ':!*.test.*' | wc -l` continua **18**.
- Firebase fica na versão 10.8 (a atualização é da 3C). `signInAnonymously` deixa de ser usado.
- Textos da interface em pt-BR. Compatível com Node 20. `npm test` e `npm run build` passam a cada tarefa.
- Commits terminam com as linhas de atribuição do ambiente (`Co-Authored-By` e `Claude-Session`).

## Decisões deste plano (o casal pode discordar)

1. **Popup primeiro, redirecionamento só se o popup for bloqueado.** O redirecionamento pode falhar em navegadores que isolam o armazenamento de outros sites (iPhone); o passo a passo manda testar nos dois celulares.
2. **O app não confere e-mail nenhum.** Quem decide é a regra do Firestore. Uma conta não autorizada vê "Esta conta não tem acesso" e nada é carregado nem gravado.
3. **Sair** limpa os dados da tela. Os backups locais do navegador (`localStorage`) ficam como estão, como hoje.
4. **O PIN some por inteiro**: tela, estado, configuração em Ajustes e a chave local `fluxo-casal-pin` (removida uma vez ao abrir o app).
5. **Ordem de publicação:** primeiro o app novo (que funciona com as regras abertas ou fechadas), depois as regras fechadas. Assim nunca existe um momento em que o casal fica sem acesso.

## Review Focus

- Conta Google **não autorizada** (`permission-denied`) nunca mostra dados e nunca grava nada (T3).
- Fechar o popup, ou ele ser bloqueado, não deixa a tela presa em "Entrando…" (T1, T2).
- **Sair e entrar com outra conta** não deixa dados da conta anterior na tela (T3).
- Erro de rede ao carregar (que não é permissão) mostra "Não foi possível carregar" com "Tentar de novo" e **não grava** o estado padrão sobre a nuvem (T3).
- O arquivo de regras exige `email_verified` e nega todo o resto, e não contém nenhum e-mail real (T5).

---

### Task 1: Ajudantes de login (`src/lib/auth.js`) e limpeza do PIN local

**Files:**
- Create: `src/lib/auth.js`
- Modify: `src/lib/firebase.js`, `src/lib/prefs.js`
- Test: `src/lib/auth.test.js`, `src/lib/prefs.test.js`

**Interfaces:**
- Produces (em `src/lib/auth.js`):
  - `isPermissionDenied(error: unknown): boolean` — `true` se `error?.code` é `"permission-denied"` ou `"firestore/permission-denied"`.
  - `signInWithGoogle(deps?: { auth, provider, popup, redirect }): Promise<"signed-in" | "redirecting" | "cancelled">` — chama `popup(auth, provider)`; se o erro for `auth/popup-blocked` ou `auth/operation-not-supported-in-this-environment`, chama `redirect(auth, provider)` e devolve `"redirecting"`; `auth/popup-closed-by-user` e `auth/cancelled-popup-request` devolvem `"cancelled"`; qualquer outro erro é relançado. Os padrões de `deps` vêm de `src/lib/firebase.js` e `firebase/auth`.
  - `signOutUser(deps?: { auth, signOut }): Promise<void>`.
- Produces (em `src/lib/firebase.js`): `export const googleProvider` — `GoogleAuthProvider` com `setCustomParameters({ prompt: "select_account" })`.
- Produces (em `src/lib/prefs.js`): `clearLegacyPin(): void` remove `fluxo-casal-pin` do `localStorage`. (`PIN_KEY`, `loadPin` e `savePin` só saem na T3, junto com o último uso.)

- [ ] **Step 1: Escrever os testes que falham.** `auth.test.js`, com `popup`/`redirect`/`signOut` como `vi.fn()` injetados: popup que resolve → `"signed-in"` e `redirect` não é chamado; popup que rejeita com `{ code: "auth/popup-blocked" }` → `"redirecting"` e `redirect` chamado uma vez com `(auth, provider)`; `auth/popup-closed-by-user` e `auth/cancelled-popup-request` → `"cancelled"`, sem redirect; `{ code: "auth/network-request-failed" }` → a promessa rejeita com esse erro; `isPermissionDenied` dá `true` para os dois códigos e `false` para `{ code: "unavailable" }`, `null` e `"texto"`; `signOutUser` chama `signOut(auth)`. `prefs.test.js`: com `localStorage.setItem("fluxo-casal-pin", "1234")`, `clearLegacyPin()` deixa `getItem` em `null` e não mexe na chave do tema.
- [ ] **Step 2: Rodar** `npx vitest run src/lib/auth.test.js src/lib/prefs.test.js` — esperado: FALHA.
- [ ] **Step 3: Implementar** `src/lib/auth.js`, o `googleProvider` em `firebase.js` e `clearLegacyPin` em `prefs.js`. Nada é removido nesta tarefa.
- [ ] **Step 4: Rodar** `npm test` e `npm run build` — esperado: PASSA.
- [ ] **Step 5: Commit** `feat: ajudantes de login com Google e limpeza do PIN local`.

---

### Task 2: Tela de entrada (`src/screens/LoginScreen.jsx`)

**Files:**
- Create: `src/screens/LoginScreen.jsx`
- Test: `src/screens/LoginScreen.test.jsx`

**Interfaces:**
- Consumes: `Btn` e o tema de `components/ui` e `theme.js` (mesmo visual da antiga `PinLockScreen`).
- Produces: `LoginScreen({ status, email, error, onSignIn, onSignOut, onRetry, theme, toggleTheme })` com `status` em `"signedOut" | "signingIn" | "checking" | "denied" | "error"`:
  - `signedOut`: título "Fluxo do Casal", botão **"Entrar com Google"** (chama `onSignIn`); se `error` vier preenchido, mostra o texto do erro.
  - `signingIn`: botão desabilitado com "Entrando…".
  - `checking`: texto "Verificando acesso…", sem botões.
  - `denied`: "Esta conta não tem acesso a este painel." com o `email` (se vier) e o botão **"Trocar de conta"** (chama `onSignOut`).
  - `error`: "Não foi possível carregar seus dados. Verifique a conexão." com **"Tentar de novo"** (chama `onRetry`) e **"Sair"** (chama `onSignOut`).

- [ ] **Step 1: Escrever os testes que falham:** um por estado, conferindo os textos acima e os botões; clicar em "Entrar com Google" chama `onSignIn` uma vez; em `signingIn` o botão está `disabled`; em `denied` aparece o e-mail recebido e "Trocar de conta" chama `onSignOut`; em `error` "Tentar de novo" chama `onRetry`; em `checking` não há nenhum `button` além do alternador de tema.
- [ ] **Step 2: Rodar** `npx vitest run src/screens/LoginScreen.test.jsx` — esperado: FALHA.
- [ ] **Step 3: Implementar** o componente, reaproveitando a estrutura visual de `PinLockScreen.jsx`.
- [ ] **Step 4: Rodar** o mesmo comando e depois `npm test` — esperado: PASSA.
- [ ] **Step 5: Commit** `feat: tela de entrada com Google e estados de acesso`.

---

### Task 3: App só carrega e grava autenticado; PIN removido (itens 1 e 2)

**Files:**
- Modify: `src/App.jsx`, `src/lib/prefs.js` (remover `PIN_KEY`, `loadPin` e `savePin`; o teste de `prefs.test.js` passa a afirmar que eles não são mais exportados)
- Delete: `src/screens/PinLockScreen.jsx`; remover os testes do PIN em `src/forms/forms.test.jsx` (`describe("PinLockScreen"…)`) e qualquer referência em `src/a11y-and-confirm.test.jsx`/`src/settings.test.jsx` às props `savedPin`/`setSavedPin`
- Test: `src/App.test.jsx` (novo)

**Interfaces:**
- Consumes: `signInWithGoogle`, `signOutUser`, `isPermissionDenied` (T1); `LoginScreen` (T2); `clearLegacyPin` (T1).
- Produces: `App` com este fluxo, nesta ordem de decisão: sem usuário → `LoginScreen status="signedOut"` (ou `"signingIn"` durante o clique); usuário e ainda sem dados → `status="checking"`; `onSnapshot` ou `hydrate` falhando com `isPermissionDenied` → `status="denied"` com o e-mail do usuário; outro erro de carga → `status="error"`; dados carregados → o app de hoje, **sem tela de PIN**. `onSnapshot` é assinado só depois de haver usuário (já é assim). Sair (`onSignOut`) faz `signOutUser`, `setData(null)`, `setReady(false)` e zera `hasHydratedFromServer`. O `App` passa `user` e `onSignOut` ao `SettingsTab` (T4) e não passa mais `savedPin`/`setSavedPin`. Ao abrir, `clearLegacyPin()` roda uma vez. O `onAuthStateChanged` é o único lugar que define `user`; o retorno do redirecionamento é tratado por esse mesmo evento.

- [ ] **Step 1: Escrever os testes que falham** em `src/App.test.jsx`, com `vi.mock("firebase/auth")`, `vi.mock("firebase/firestore")` e `vi.mock("./lib/firebase")` (`auth`, `db`, `appId`, `googleProvider`, `LEGACY_APP_IDS: []`), onde `onAuthStateChanged` guarda o callback para o teste disparar com `null` ou `{ email: "teste@exemplo.test", uid: "u1" }`, e `onSnapshot` guarda os callbacks de sucesso e de erro:
  - sem usuário: aparece "Entrar com Google" e **não** aparece "DESBLOQUEAR PAINEL"; `onSnapshot` não foi chamado;
  - clicar em "Entrar com Google" chama `signInWithPopup`;
  - com usuário e `onSnapshot` falhando com `{ code: "permission-denied" }`: aparece "Esta conta não tem acesso a este painel." com `teste@exemplo.test`; `setDoc` **nunca** é chamado; nenhum texto de dado financeiro aparece;
  - com usuário e `onSnapshot` falhando com `{ code: "unavailable" }`: aparece "Não foi possível carregar seus dados" e "Tentar de novo"; `setDoc` nunca é chamado;
  - com usuário e `onSnapshot` entregando um documento existente (`exists: () => true`, `data: () => ({ transactions: [] … })`): o painel abre direto, sem PIN;
  - sair e voltar a disparar `onAuthStateChanged` com outro usuário: nada da conta anterior permanece na tela até a nova carga.
- [ ] **Step 2: Rodar** `npx vitest run src/App.test.jsx` — esperado: FALHA.
- [ ] **Step 3: Implementar** as mudanças em `App.jsx` descritas em **Interfaces**: remover `signInAnonymously`, `savedPin`, `isUnlocked`, `loadPin`, o import e uso de `PinLockScreen`; adicionar o estado `authError`, `signingIn` e `loadError` (`null | "denied" | "error"`); o `onSnapshot` de erro e o `.catch` do `hydrate` classificam com `isPermissionDenied`; a guarda de renderização passa a escolher o `status` do `LoginScreen`; "Tentar de novo" faz `window.location.reload()`.
- [ ] **Step 4: Rodar** `npm test`, `npm run build` e `git grep -h "setDoc(\|getDoc(\|onSnapshot(\|shared_state" -- src ':!*.test.*' | wc -l` — esperado: tudo passa e a contagem é **18**.
- [ ] **Step 5: Commit** `feat: entrada com Google, acesso negado sem gravar e remoção do PIN`.

---

### Task 4: Conta em Ajustes no lugar do PIN

**Files:**
- Modify: `src/SettingsCenter.jsx`, `src/App.jsx` (props)
- Test: `src/settings.test.jsx`

**Interfaces:**
- Consumes: `user` e `onSignOut` vindos do `App` (T3).
- Produces: `SettingsTab` aceita `user` (`{ email }`) e `onSignOut`; o bloco "PIN de Segurança" é substituído por **"Conta"**: mostra "Conectado como <email>" e o botão **"Sair"**; as props `savedPin` e `setSavedPin` deixam de existir.

- [ ] **Step 1: Escrever os testes que falham** em `settings.test.jsx`: abre Ajustes com `user={{ email: "teste@exemplo.test" }}` e mostra "Conectado como teste@exemplo.test"; clicar em "Sair" chama `onSignOut`; o texto "PIN de Segurança", "Redefinir PIN" e "Remover PIN" **não** aparece; atualizar o helper `open()` dos testes existentes para não passar `savedPin`/`setSavedPin`.
- [ ] **Step 2: Rodar** `npx vitest run src/settings.test.jsx` — esperado: FALHA.
- [ ] **Step 3: Implementar** o bloco "Conta" no lugar do bloco do PIN e remover as props antigas do `SettingsTab` e da chamada no `App.jsx`.
- [ ] **Step 4: Rodar** `npm test` — esperado: PASSA.
- [ ] **Step 5: Commit** `feat: Conta e Sair em Ajustes no lugar do PIN`.

---

### Task 5: Regras do Firestore, passo a passo e conferência (item 2)

**Files:**
- Create: `firestore.rules`, `docs/seguranca/passo-a-passo.md`, `scripts/verify-locked.mjs`, `src/lib/firebaseConfig.js` (só `export const firebaseConfig = {…}`, movido de `src/lib/firebase.js`, que passa a importá-lo e a reexportá-lo)
- Test: `src/rules.test.js`
- Modify: `docs/superpowers/specs/2026-12-10-plano-melhorias-design.md` (parágrafo "Divisão da fase 3")

**Interfaces:**
- Produces:
  - `firestore.rules` com `rules_version = '2'`, a função `allowed()` (`request.auth != null`, `request.auth.token.email_verified == true` e `request.auth.token.email in ['__EMAIL_FELIPE__', '__EMAIL_SARA__']`) e **uma única** regra `match /{document=**} { allow read, write: if allowed(); }`.
  - `docs/seguranca/passo-a-passo.md`, em pt-BR e **sem e-mails**, com esta ordem: (1) exportar backup JSON em Ajustes; (2) Firebase → Authentication → Sign-in method → ligar **Google**; (3) Authentication → Settings → Authorized domains → adicionar o domínio do GitHub Pages (`projetos-sc.github.io`; confirmar o endereço real em GitHub → Settings → Pages); (4) mesclar o PR e esperar o deploy; (5) abrir o site nos dois celulares e entrar com a conta Google de cada um (testar popup e, se falhar, anotar o erro); (6) Firestore → Rules → colar o texto de `firestore.rules` trocando os marcadores pelos e-mails reais → Publish; (7) desligar o provedor **Anonymous**; (8) conferir com o script e abrindo o site numa janela anônima com outra conta Google; **como voltar atrás**: Firestore → Rules → histórico → restaurar a versão anterior (as regras antigas abertas) e reativar Anonymous.
  - `scripts/verify-locked.mjs`: importa `firebaseConfig` de `src/lib/firebaseConfig.js`, inicializa `firebase/app` + `firebase/firestore` **sem fazer login**, tenta `getDoc` do documento `artifacts/fluxo-casal-producao/public/data/finances/shared_state` e imprime `TRAVADO` (código `permission-denied`) com saída 0, ou `ABERTO: qualquer pessoa consegue ler` com saída 1; qualquer outro erro imprime a causa e sai com 2.

- [ ] **Step 1: Escrever o teste que falha** `src/rules.test.js`, lendo `firestore.rules` e `docs/seguranca/passo-a-passo.md` como texto: o arquivo de regras contém `__EMAIL_FELIPE__`, `__EMAIL_SARA__`, `email_verified == true` e `request.auth != null`; tem **exatamente um** `match /{document=**}`; **não** contém nenhum endereço real (nenhuma correspondência de `/[\w.+-]+@[\w-]+\.[\w.]+/` fora dos marcadores) e o mesmo vale para o passo a passo e para o `README`/docs da pasta `docs/seguranca`; o passo a passo cita o domínio `projetos-sc.github.io`, "backup" e "voltar atrás".
- [ ] **Step 2: Rodar** `npx vitest run src/rules.test.js` — esperado: FALHA (arquivos não existem).
- [ ] **Step 3: Criar** os três arquivos e o parágrafo da spec ("A fase 3 foi dividida: 3A acesso seguro (este plano), 3B armazenamento por item com centavos e histórico, 3C backups diários e Firebase atualizado").
- [ ] **Step 4: Verificação final da fase** (cada comando com a saída esperada):
  - `npm ci && npm test` → todos os arquivos passam, no Node 22 e no Node 20; `npm run build` → "built in";
  - `git grep -h "setDoc(\|getDoc(\|onSnapshot(\|shared_state" -- src ':!*.test.*' | wc -l` → `18`;
  - `git grep -nE "[A-Za-z0-9._+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}" -- . ':!package-lock.json' ':!*.test.*'` → nada que seja e-mail pessoal (conferir cada linha);
  - `node scripts/verify-locked.mjs` → hoje deve imprimir `ABERTO` (as regras ainda não foram trocadas); registrar a saída no ledger;
  - compatibilidade com a fase 2: `git merge --no-commit --no-ff claude/fase-2-regras-17969266286699` numa cópia de trabalho temporária, `npm ci && npm test && npm run build`, e abortar o merge; se houver conflito, registrar os arquivos no ledger e resolver só se for trivial;
  - abrir o app compilado no Chromium (sem credenciais): aparece a tela "Entrar com Google", sem erro no console. **Não** entrar com nenhuma conta.
- [ ] **Step 5: Commit** `feat: regras do Firestore com marcadores, passo a passo e verificação`; depois enviar a branch com `git push -u origin <branch>`.

Nota para o PR: abrir com **base na branch da fase 1** até o `projetos-sc/FluxoSaraeFelipe#5` ser mesclado; depois trocar a base para `main`. A descrição **não** pode conter os e-mails.
