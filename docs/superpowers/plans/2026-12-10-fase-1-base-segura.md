# Fase 1 — Base segura: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preparar o Fluxo do Casal para as próximas fases: testes automáticos, CI, Tailwind compilado, código dividido por telas e os bugs de data e de usabilidade da fase 1 corrigidos, sem tocar nos dados.

**Architecture:** Funções puras vão para `src/lib/` com testes (Vitest). Tema e componentes base saem do `App.jsx` para `src/theme.js` e `src/components/ui.jsx`. Cada tela e cada formulário ganha seu arquivo. O `App.jsx` fica só com a casca (login anônimo, sincronização, navegação). A lógica de sincronização com o Firestore **não muda** nesta fase.

**Tech Stack:** React 18, Vite 5, Firebase 10.8 (não atualizar agora), Recharts, Tailwind 3.4 (novo), Vitest + jsdom + Testing Library (novo).

**Spec:** `docs/superpowers/specs/2026-12-10-plano-melhorias-design.md` (seção "Fase 1")

## Global Constraints

- Branch própria `claude/fase-1-base-segura-*`, criada a partir de `claude/plano-melhorias-*`. Nunca commitar na `main` (push na `main` publica o site).
- Nenhum dado é tocado: caminhos do Firestore (`artifacts/{appId}/public/data/finances/shared_state` e `..._backup_weekly`), formato dos dados, `migrateData` e a lógica de `hydrate` e de salvamento do `App.jsx` ficam como estão.
- Firebase continua na versão atual (a atualização é da fase 3).
- Aparência idêntica à atual. Textos da interface em português (pt-BR).
- Fuso para datas: `America/Sao_Paulo`.
- Node 20. Cada commit termina com as linhas `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: https://claude.ai/code/session_01Jux6XbXmx9icutWjV9wm44`.
- Não commitar `node_modules`, `dist` nem nenhum arquivo de backup ou dado financeiro (repositório público).
- Comandos de verificação: `npm test` (vitest run) e `npm run build`.

## Review Focus

- Virada do dia/mês em Brasília (23h30 do último dia do mês): `todayStr`/`currentMonthStr` devem seguir o horário local (Task 1).
- Valor digitado em formato brasileiro (`1.234,56`, `12,5`, vazio, texto): vira número certo ou `null`, nunca `NaN` gravado (Tasks 1 e 8).
- Telas abertas com dados vazios (sem cartões, lançamentos, investimentos): renderizam sem erro e mostram o estado vazio (Task 6).
- Nome de perfil apagado por completo: o nome antigo volta e nada é gravado (Task 9).
- Cancelar a exclusão de uma meta não apaga a meta; card clicável também funciona pelo teclado (Tasks 4 e 9).

---

### Task 1: Datas no horário de Brasília e formatação (item 8)

**Files:**
- Create: `src/lib/dates.js`, `src/lib/format.js`, `src/test/setup.js`
- Test: `src/lib/dates.test.js`, `src/lib/format.test.js`
- Modify: `package.json`, `vite.config.js`, `src/App.jsx:96-99,153-171`, `src/dataConfig.js:120-124`, `src/SettingsCenter.jsx:375`

**Interfaces:**
- Produces: `todayStr(now?: Date): string` ("YYYY-MM-DD"), `currentMonthStr(now?: Date): string` ("YYYY-MM"), `addMonths(month: string, delta: number): string` (mês vazio → `currentMonthStr()`), todos em `src/lib/dates.js`; `fmtCurrency(n)`, `fmtDate(s)`, `fmtMonthLabel(m)` e `parseDecimal(input: string|number): number|null` em `src/lib/format.js`.

- [ ] **Step 1: Instalar ferramentas de teste.** `npm i -D vitest@^2 jsdom @testing-library/react`. Em `package.json` adicionar o script `"test": "vitest run"`. Em `vite.config.js` importar `defineConfig` de `vitest/config` e adicionar `test: { environment: "jsdom", setupFiles: ["./src/test/setup.js"] }`. Criar `src/test/setup.js`: `afterEach(cleanup)` (do Testing Library) e um stub de `ResizeObserver` (classe com `observe/unobserve/disconnect` vazios), que o Recharts exige no jsdom.
- [ ] **Step 2: Escrever os testes que falham** em `dates.test.js`, com os valores abaixo.
  - `todayStr(new Date("2026-12-11T00:30:00Z"))` → `"2026-12-10"`
  - `todayStr(new Date("2026-12-11T03:00:00Z"))` → `"2026-12-11"`
  - `currentMonthStr(new Date("2027-01-01T02:30:00Z"))` → `"2026-12"`
  - `currentMonthStr(new Date("2026-12-01T02:59:59Z"))` → `"2026-11"`
  - `addMonths("2026-12", 1)` → `"2027-01"`; `addMonths("2026-01", -1)` → `"2025-12"`; `addMonths("", 0)` → `currentMonthStr()`

  Em `format.test.js`:
  - `fmtCurrency(1234.5)` → `"R$ 1.234,50"`
  - `fmtDate("2026-12-31")` → `"31/12/2026"`
  - `fmtMonthLabel("2026-12")` começa com `"Dez"`
  - `parseDecimal("1.234,56")` → `1234.56`; `"12,5"` → `12.5`; `"1234.56"` → `1234.56`; `" 7 "` → `7`; `12` → `12`; `"-5"` → `-5`; `""`, `"abc"`, `null` → `null`
- [ ] **Step 3: Rodar `npx vitest run src/lib`.** Esperado: FAIL (módulos não existem).
- [ ] **Step 4: Implementar.** `todayStr` usa `Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" })` (formato `YYYY-MM-DD`); `currentMonthStr` é `todayStr(now).slice(0, 7)`. `fmtCurrency`, `fmtDate`, `fmtMonthLabel` são movidas **sem mudar comportamento** de `App.jsx`. `parseDecimal`: com ponto e vírgula juntos, remove os pontos e troca a vírgula por ponto; só com vírgula, troca por ponto; resultado não finito → `null`.
- [ ] **Step 5: Trocar os usos.** Em `App.jsx` remover as definições locais de `todayStr`, `currentMonthStr`, `fmtCurrency`, `fmtDate`, `fmtMonthLabel`, `addMonths` e importar das novas libs. Em `dataConfig.js` remover a `addMonths` duplicada e importar de `./lib/dates`. Em `SettingsCenter.jsx` o nome do backup passa a usar `todayStr()`.
- [ ] **Step 6: Verificar.** `npm test` → PASS. `npm run build` → sucesso. `grep -rn "toISOString\|new Date()" src` deve listar **somente** `src/lib/dates.js` (e `new Date(...)` com argumentos não conta).
- [ ] **Step 7: Commit** — `fix: datas e mês no horário de Brasília; extrai formatação para src/lib`

---

### Task 2: Higiene do repositório, lockfile e CI (itens 18, 19, 20)

**Files:**
- Create: `.gitignore`, `.github/workflows/ci.yml`, `package-lock.json`
- Delete: `fluxo_do_casal_oficial_nuvem (2).tsx`
- Modify: `.github/workflows/deploy.yml`

**Interfaces:**
- Consumes: scripts `npm test` e `npm run build` (Task 1).

- [ ] **Step 1: `.gitignore`** com `node_modules`, `dist`, `.env*`, `*.log`, `.DS_Store`.
- [ ] **Step 2: Remover** o arquivo `.tsx` solto com `git rm`.
- [ ] **Step 3: Gerar o lockfile** com `npm install --package-lock-only` e commitar `package-lock.json`.
- [ ] **Step 4: `ci.yml`.** Dispara em `pull_request` e `workflow_dispatch`. `permissions: contents: read`. Passos: checkout, Node 20 com cache npm, `npm ci`, `npm test`, `npx vite build --base=./`.
- [ ] **Step 5: `deploy.yml`.** Trocar `npm install` por `npm ci` e inserir `npm test` antes do build (um teste quebrado impede a publicação).
- [ ] **Step 6: Verificar.** `rm -rf node_modules && npm ci && npm test && npm run build` → tudo passa. `git status --short` não lista `node_modules` nem `dist`.
- [ ] **Step 7: Commit** — `chore: lockfile, .gitignore, CI em PR e testes antes do deploy`

---

### Task 3: Tailwind compilado no lugar do CDN (item 17)

**Files:**
- Create: `tailwind.config.js`, `postcss.config.js`, `src/index.css`
- Modify: `index.html`, `src/main.jsx`, `package.json`

- [ ] **Step 1: Instalar.** `npm i -D tailwindcss@^3.4 postcss autoprefixer tailwindcss-animate`.
- [ ] **Step 2: Configurar.** `tailwind.config.js` (ESM): `content: ["./index.html", "./src/**/*.{js,jsx}"]`, plugin `tailwindcss-animate`, e em `theme.extend` os keyframes e animações `shake` (deslocamento horizontal de ±4px em 0,4s) e `bounce-subtle` (sobe e desce 4px em 2s, infinita), a critério de quem implementa, pois o CDN nunca os definiu. `postcss.config.js` com `tailwindcss` e `autoprefixer`.
- [ ] **Step 3: `src/index.css`** com as 3 diretivas `@tailwind` e, em `@layer utilities`, `.pb-safe { padding-bottom: env(safe-area-inset-bottom) }` e `.hide-scrollbar` (`scrollbar-width: none` e `::-webkit-scrollbar { display: none }`).
- [ ] **Step 4:** Remover a tag `<script src="https://cdn.tailwindcss.com">` de `index.html` e importar `./index.css` em `main.jsx`.
- [ ] **Step 5: Verificar que as classes existem no CSS gerado.** `npm run build`, depois `grep -F` (um por vez) no arquivo `dist/assets/*.css` por: `.animate-in`, `.fade-in`, `.slide-in-from-bottom-6`, `.zoom-in-95`, `.animate-shake`, `.animate-bounce-subtle`, `.pb-safe`, `.hide-scrollbar`, `bg-black\/60`, `backdrop-blur-md`. Esperado: cada um encontrado pelo menos uma vez.
- [ ] **Step 6: Commit** — `build: Tailwind compilado (sem CDN) com animações e utilitários que faltavam`

---

### Task 4: Tema e componentes base; `Card` repassa props (item 16, parte 1)

**Files:**
- Create: `src/theme.js`, `src/components/ui.jsx`
- Test: `src/components/ui.test.jsx`
- Modify: `src/App.jsx` (remover o que foi movido, importar)

**Interfaces:**
- Produces em `src/theme.js`: constantes `INK, PAPER, SURFACE, COUPLE, INCOME, EXPENSE, CARD_BLUE, MUTED, BORDER, BORDER_SOFT, INCOME_BG, EXPENSE_BG, PANEL, ALERT_BG, ALERT_BORDER, MUTED_PANEL, FELIPE, SARA, OTHER, PAPER_TINT, SURFACE_TINT, PANEL_TINT`, `THEMES`, `inputCls`, `inputStyle` e `profileColor(data, profileKey): string`.
- Produces em `src/components/ui.jsx`: `Money, SectionTitle, Card, Btn, Field, Modal, ConfirmDialog, EmptyState, ProfileBadge, Dot` (mesmas props de hoje). `Card({ children, className, style, ...rest })` repassa `rest` (incluindo `onClick` e `title`) à `div`.

- [ ] **Step 1: Escrever os testes que falham** em `ui.test.jsx`:
  - `Card` com `onClick` e `title="Abrir"`: clicar chama o handler; `getByTitle("Abrir")` existe.
  - `Card` com `onClick`: tem `role="button"` e `tabIndex=0`; `keyDown` com `Enter` chama o handler.
  - `Card` sem `onClick`: **não** tem `role="button"`.
- [ ] **Step 2: Rodar** `npx vitest run src/components`. Esperado: FAIL.
- [ ] **Step 3: Mover** o bloco de constantes/temas/`inputCls`/`inputStyle`/`profileColor` para `theme.js` e os componentes listados para `ui.jsx`. No `Card`: repassar `...rest`; quando houver `onClick`, adicionar `role="button"`, `tabIndex={0}` e `onKeyDown` que dispara o `onClick` com `Enter` ou espaço.
- [ ] **Step 4: Verificar.** `npm test` e `npm run build` passam.
- [ ] **Step 5: Commit** — `refactor: extrai tema e componentes base; Card repassa onClick/title e responde ao teclado`

---

### Task 5: Lógica pura e infraestrutura fora do `App.jsx` (item 21, parte 1)

**Files:**
- Create: `src/lib/transactions.js`, `src/lib/investments.js`, `src/lib/cards.js`, `src/lib/localBackup.js`, `src/lib/prefs.js`, `src/lib/firebase.js`, `src/test/fixtures.js`
- Test: `src/lib/transactions.test.js`, `src/lib/investments.test.js`, `src/lib/cards.test.js`, `src/lib/localBackup.test.js`
- Modify: `src/App.jsx`

**Interfaces:**
- Produces: `transactionStatusInfo(t)` e `transactionAffectsBalance(t): boolean` (`transactions.js`); `getInvestmentSummary(data, profileFilter = "all")` (`investments.js`); `statementMonthForInstallment(purchaseDate, offset)` e `installmentsForCardMonth(cardPurchases, card, month)` (`cards.js`); `LOCAL_GOOD_BACKUP_KEY`, `LOCAL_PREVIOUS_BACKUP_KEY`, `clonePersistedData`, `hasMeaningfulUserData`, `readLocalBackup`, `writeLocalBackup` (`localBackup.js`); `loadTheme`, `saveTheme`, `loadPin`, `savePin` (`prefs.js`); `auth`, `db`, `appId`, `LEGACY_APP_IDS` (`firebase.js`, contém a config e o `initializeApp`). Em `fixtures.js`: `sampleData()` (via `migrateData`, perfis p1/p2/p3, 1 lançamento de 2026-12, 1 cartão, 1 compra de 100 em 3x com data `2026-12-01`, 1 investimento, 1 meta "Viagem") e `emptyData()` (`migrateData({})`).

- [ ] **Step 1: Testes de caracterização** (devem passar com o comportamento atual, ainda sem refatorar), com os valores abaixo.
  - `transactionAffectsBalance({ status: "pending" })` → `false`; `{ status: "paid" }` e `{}` → `true`.
  - `transactionStatusInfo({ direction: "out" })` → `label "Paga"`, `nextStatus "pending"`; `{ direction: "in", status: "pending" }` → `label "Pendente"`, `nextStatus "received"`.
  - `getInvestmentSummary` com investimentos de p1 (invested 100, market 120), p2 (50, 40) e p3 (999, 999): em `"all"` → `invested 150`, `market 160`, `gain 10`, `count 2`; em `"p3"` → `count 1`.
  - `installmentsForCardMonth` com compra de 100 em 3x em `2026-11-01`: `2026-11` → `33.33`, `2026-12` → `33.33`, `2027-01` → `33.34`; um mês fora → lista vazia.
  - `hasMeaningfulUserData`: `{}` → `false`; `{ transactions: [{}] }` → `true`; `{ initialBalances: { p1: 5 } }` → `true`; `{ initialBalances: { p1: 0 } }` → `false`.
- [ ] **Step 2: Rodar** `npx vitest run src/lib`. Esperado: FAIL (módulos não existem).
- [ ] **Step 3: Mover** cada função e constante para o arquivo indicado, **sem alterar o corpo**. `transactions.js` importa as cores de `src/theme.js`. `App.jsx` passa a importar tudo e usa `auth`/`db`/`appId`/`LEGACY_APP_IDS` de `lib/firebase.js`; os imports de `firebase/auth` e `firebase/firestore` usados no `useEffect` continuam no `App.jsx`.
- [ ] **Step 4: Verificar.** `npm test` e `npm run build` passam. `git diff` mostra apenas movimentação de código.
- [ ] **Step 5: Commit** — `refactor: move lógica pura e Firebase init para src/lib com testes de caracterização`

---

### Task 6: Telas em arquivos próprios (item 21, parte 2; item 16, parte 2)

**Files:**
- Create: `src/screens/Dashboard.jsx`, `src/screens/TransactionsTab.jsx`, `src/screens/CardsTab.jsx`, `src/screens/InvestmentsTab.jsx` (inclui `GoalsSection`)
- Test: `src/screens/screens.test.jsx`
- Modify: `src/App.jsx`

**Interfaces:**
- Consumes: Tasks 1, 4 e 5 (libs, `ui.jsx`, `theme.js`, `fixtures.js`).
- Produces: `export default` em cada arquivo, com **as mesmas props de hoje** (`Dashboard({ data, month, profileFilter, profileName, setTab, setModal, setData, showToast })`, etc.).

- [ ] **Step 1: Escrever os testes que falham** em `screens.test.jsx`. `month = "2026-12"`, `profileName = (k) => k`, funções com `vi.fn()`.
  - Cada tela renderiza com `sampleData()` sem erro: Dashboard mostra "Saldo Real Acumulado"; TransactionsTab mostra "Lançamentos"; CardsTab mostra o nome do cartão da fixture; InvestmentsTab mostra o nome do ativo.
  - Cada tela renderiza com `emptyData()` sem erro: TransactionsTab mostra "Nenhum lançamento" e CardsTab mostra "Nenhum cartão".
  - Dashboard, `profileFilter="all"`: clicar no card "Patrimônio Investido do Casal" chama `setTab("investments")`.
- [ ] **Step 2: Rodar** `npx vitest run src/screens`. Esperado: FAIL.
- [ ] **Step 3: Mover** cada função de tela para seu arquivo, sem alterar o corpo, e importar no `App.jsx`.
- [ ] **Step 4: Verificar.** `npm test` e `npm run build` passam.
- [ ] **Step 5: Commit** — `refactor: separa telas em src/screens; card de investimentos volta a abrir a aba`

---

### Task 7: Formulários, tela de PIN, limpeza de código morto (item 21, parte 3)

**Files:**
- Create: `src/forms/ModalRouter.jsx`, `src/forms/TransactionForm.jsx`, `src/forms/CardForm.jsx`, `src/forms/CardPurchaseForm.jsx`, `src/forms/InvestmentForm.jsx`, `src/forms/GoalForm.jsx`, `src/forms/GoalAdjustForm.jsx`, `src/screens/PinLockScreen.jsx`
- Modify: `src/App.jsx`, `src/dataConfig.js`

- [ ] **Step 1: Mover** `ModalRouter`, cada formulário e `PinLockScreen` para os arquivos acima, sem alterar o corpo. `ModalRouter` deixa de receber `addCategory` e `addBank` (nenhum formulário os usa).
- [ ] **Step 2: Remover código morto:** `STORAGE_KEY`, `saraProfileKey`, os callbacks `addCategory` e `addBank`, o efeito que redireciona abas `budgets`/`psalms`/`bills` (nada define essas abas), `bills` e `budgetLimits` do `DEFAULT_STATE`, e todo identificador importado que só aparece na própria linha de import (conferir um a um com `grep -c`). Manter `lastAutoBackup` (é guardado nos dados da nuvem).
- [ ] **Step 3: Verificar.** `npm test` e `npm run build` passam. `wc -l src/App.jsx` fica abaixo de 550 linhas (hoje são 1.523).
- [ ] **Step 4: Conferir que os dados não foram tocados.** Contar as chamadas de nuvem antes e depois: `git grep -c "setDoc(\|getDoc(\|onSnapshot(\|shared_state" main -- src` contra o mesmo comando na árvore de trabalho. A soma de ocorrências deve ser a mesma.
- [ ] **Step 5: Conferência visual (não commitada).** Montar no diretório do scratchpad um harness Vite temporário que renderiza as telas com `sampleData()` e o `index.css`; tirar screenshots com o Chromium do Playwright (claro e escuro, largura 390 e 1280) e olhar se layout, cores, modal e animação estão normais. Registrar no relatório final o que foi visto.
- [ ] **Step 6: Commit** — `refactor: extrai formulários e PIN; remove código morto`

---

### Task 8: Saldo inicial sem `prompt()` nem `getElementById` (item 22, parte 1)

**Files:**
- Modify: `src/components/ui.jsx`, `src/screens/Dashboard.jsx`, `src/SettingsCenter.jsx`
- Test: `src/screens/dashboard-balance.test.jsx`, `src/settings.test.jsx`

**Interfaces:**
- Consumes: `parseDecimal` (Task 1), `Modal`, `Btn`, `Field`.
- Produces: `PromptDialog({ title: string, label: string, initialValue: string, onConfirm(value: string): void, onClose(): void })` em `ui.jsx`.

- [ ] **Step 1: Escrever os testes que falham.**
  - Dashboard, `profileFilter="p1"`: clicar em "Ajustar base inicial" abre um diálogo (não chama `window.prompt`). Digitar `1.234,56` e confirmar chama `setData` com uma função que, aplicada a `{ initialBalances: {} }`, gera `initialBalances.p1 === 1234.56`.
  - Digitar `abc` e confirmar: `showToast("Valor inválido")` e `setData` **não** é chamado.
  - `profileFilter="all"`: continua `showToast("Selecione um perfil específico para alterar a base inicial.")`.
  - SettingsTab (`contextTab="dashboard"`, `profileFilter="p1"`, `window.confirm` simulado como `true`): o campo tem `aria-label="Saldo inicial de Felipe"`; digitar `1.234,56` e clicar "Salvar base" chama `setData` com `p1 === 1234.56`; `abc` → `showToast("Saldo inválido")`, sem `setData`.
- [ ] **Step 2: Rodar** os testes. Esperado: FAIL.
- [ ] **Step 3: Implementar.** `PromptDialog` em `ui.jsx` (campo controlado, botões "Cancelar" e "Confirmar"). O Dashboard guarda `editingBalance` em estado e usa `parseDecimal`. Em `SettingsCenter.jsx` criar o componente local `InitialBalanceField({ profile, value, onSave })` com estado controlado e `aria-label`, substituindo `defaultValue` + `document.getElementById`; usa `parseDecimal` e mantém o `window.confirm` existente.
- [ ] **Step 4: Verificar.** `npm test` e `npm run build` passam.
- [ ] **Step 5: Commit** — `feat: saldo inicial por janela do app, aceita formato brasileiro`

---

### Task 9: Nome de perfil, exclusão de meta e acessibilidade (item 22, parte 2)

**Files:**
- Modify: `src/SettingsCenter.jsx`, `src/screens/InvestmentsTab.jsx`, `src/screens/CardsTab.jsx`, `src/components/ui.jsx`, `src/App.jsx`
- Test: `src/settings.test.jsx`, `src/screens/screens.test.jsx`

- [ ] **Step 1: Escrever os testes que falham.**
  - SettingsTab: alterar o campo "Felipe" para "Felipe Souza" **não** chama `setData`; ao sair do campo (`blur`) chama `setData` uma vez com a função que renomeia `p1`. Apagar tudo e sair do campo: `setData` não é chamado e o campo volta a "Felipe".
  - InvestmentsTab (`profileFilter="all"`): clicar no botão de nome "Excluir meta Viagem" abre confirmação; `removeItem` **não** foi chamado; "Cancelar" mantém tudo; repetir e "Excluir" chama `removeItem("goals", id)`.
  - Botões só com ícone têm nome acessível: `getByRole("button", { name })` para `"Fechar"` (modal), `"Mês anterior"`, `"Próximo mês"`, `"Editar cartão <nome>"`, `"Excluir cartão <nome>"`, `"Excluir compra <descrição>"`, `"Excluir ativo <descrição>"`.
- [ ] **Step 2: Rodar** os testes. Esperado: FAIL.
- [ ] **Step 3: Implementar.** Componente local `ProfileNameInput` em `SettingsCenter.jsx`: estado local, grava em `onBlur` ou `Enter`, usa `trim()`, vazio ou igual ao atual → só restaura o texto. Meta: `ConfirmDialog` (título "Excluir meta?", mensagem "Apagar esta meta permanentemente?"). Adicionar `aria-label` aos botões listados no Step 1 (os que já têm `title`, como Copiar, Excluir lançamento, tema, Ajustes e o botão de adicionar, já têm nome acessível).
- [ ] **Step 4: Verificar.** `npm test` e `npm run build` passam; rodar `npm audit --omit=dev` e anotar o número de vulnerabilidades para o relatório (a correção é da fase 3).
- [ ] **Step 5: Commit** — `feat: renomear perfil só ao sair do campo, confirmar exclusão de meta, nomes acessíveis nos botões`
- [ ] **Step 6: Publicar a branch.** `git push -u origin <branch>` (com até 4 tentativas em caso de erro de rede). **Não abrir PR**, a menos que seja pedido.
