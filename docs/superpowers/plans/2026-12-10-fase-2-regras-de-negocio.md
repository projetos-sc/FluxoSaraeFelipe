# Fase 2 — Regras de negócio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corrigir as regras de cartão, fatura, patrimônio e valores do app (itens 9–15 e 22 da auditoria) sem mudar a forma como o Firestore é lido e gravado.

**Architecture:** As faturas deixam de ser lançamentos gravados e passam a ser **derivadas** dos cartões e compras a cada render (`withCardStatements`), e o "pago" fica numa única fonte: `data.paidStatements`. Toda a regra de ciclo (fechamento, vencimento, parcelas, corte) vive em `src/lib/cards.js` e `src/lib/money.js`, puras e testadas; as telas só chamam essas funções.

**Tech Stack:** React 18, Vite 5, Vitest 2 + @testing-library/react, jsdom 25 (já instalados na fase 1).

**Spec:** `docs/superpowers/specs/2026-12-10-plano-melhorias-design.md` (seção "Fase 2").

## Global Constraints

- Base: esta branch parte da branch da fase 1 (`claude/fase-1-base-segura-179691863825117`, PR `projetos-sc/FluxoSaraeFelipe#5`). Nunca commitar na `main` (o push na `main` publica o site).
- Firestore intocado: nenhuma mudança em `setDoc`, `getDoc`, `onSnapshot` nem nos caminhos `shared_state*`. `git grep -h "setDoc(\|getDoc(\|onSnapshot(\|shared_state" -- src ':!*.test.*'` deve continuar com **18 linhas**.
- Dinheiro continua gravado em **reais** (centavos gravados são da fase 3). Somas e parcelas são calculadas em centavos inteiros.
- Formato gravado muda só em 3 pontos: `settings.cardStatementStartMonth` (novo), `netWorthHistory[].byProfile` (novo) e lançamentos de fatura (`isCardStatement`) deixam de ser gravados.
- Textos da interface em pt-BR. Valores na tela sempre via `fmtCurrency`.
- Compatível com Node 20 (CI e deploy). `npm test` e `npm run build` passam a cada tarefa.
- Commits terminam com as linhas de atribuição do ambiente (`Co-Authored-By` e `Claude-Session`).

## Decisões deste plano (o casal pode discordar)

1. **Vencimento:** se `dueDay <= closingDay`, a fatura vence no mês **seguinte** ao do fechamento (ex.: fecha 25, vence 5). Hoje ela cai sempre no mesmo mês. Para cartões com `dueDay > closingDay` nada muda. Vencimentos informados pelo casal: cartão da Sara vence dia 3 e o de Felipe dia 20; os dias de fechamento ainda não são conhecidos. Um cartão que vence dia 3 quase sempre fecha no fim do mês anterior (`dueDay <= closingDay`), então a fatura da Sara deve passar a cair no mês seguinte ao de hoje; o de Felipe (vence dia 20) deve ficar como está.
2. **Cartão arquivado** continua gerando as faturas que já tinha (histórico e pendências), mas some da escolha de cartão em novas compras.
3. **Pago:** lançamento e aba Cartões leem e gravam o mesmo `paidStatements`. Faturas já marcadas como pagas nos dois lugares antigos são preservadas na migração.
4. **Histórico de patrimônio antigo** (sem `byProfile`) só aparece na visão do casal; nas visões de Felipe ou Sara é omitido, porque não dá para saber de quem era o valor.
5. **Compra nova:** a data padrão é hoje quando o mês exibido é o atual; senão é o dia 1 do mês exibido. Compras antigas já têm dia 1, então continuam na mesma fatura.

## Review Focus

- Compra feita **no dia do fechamento** fica na fatura daquele mês; no dia seguinte vai para a seguinte (T2).
- Fatura marcada como paga só num dos dois lugares antigos continua **paga** depois da migração (T3).
- Cartão **arquivado** continua com faturas antigas visíveis e some do formulário de compra (T5).
- Histórico de patrimônio antigo, sem `byProfile`, não quebra nem inventa valor por perfil (T6).
- Valor **vazio, zero, negativo ou "abc"** nos formulários é recusado com aviso e não grava nada (T9).

---

### Task 1: Dinheiro em centavos (`src/lib/money.js`)

**Files:**
- Create: `src/lib/money.js`
- Test: `src/lib/money.test.js`

**Interfaces:**
- Produces:
  - `toCents(value: number): number` — `Math.round(Number(value) * 100)`; não numérico vira 0.
  - `fromCents(cents: number): number` — `Math.round(cents) / 100`.
  - `addMoney(a: number, b: number): number` — soma em centavos.
  - `sumMoney(values: number[]): number` — soma em centavos.
  - `splitInstallments(totalCents: number, count: number): number[]` — `count` itens; os `count-1` primeiros valem `Math.floor(totalCents / count)`; o último leva o resto.
  - `parsePositiveMoney(value: string | number, allowZero = false): number | null` — `Number(value)`; devolve o valor arredondado a 2 casas se for finito e `> 0` (ou `>= 0` com `allowZero`); senão `null`. Vazio e `"abc"` dão `null`.

- [ ] **Step 1: Escrever os testes que falham** em `src/lib/money.test.js`, com estas asserções:
  - `sumMoney(Array(10).fill(0.1))` é exatamente `1`; `addMoney(0.1, 0.2)` é exatamente `0.3`.
  - `splitInstallments(10000, 3)` é `[3333, 3333, 3334]`; `splitInstallments(10000, 1)` é `[10000]`; a soma de qualquer divisão é o total.
  - `parsePositiveMoney` dá `12.5` para `"12.5"`; `null` para `"0"`, `"-3"`, `""`, `"abc"`, `NaN`; `0` para `"0"` com `allowZero`; `null` para `"-1"` com `allowZero`.
- [ ] **Step 2: Rodar** `npx vitest run src/lib/money.test.js` — esperado: FALHA (módulo não existe).
- [ ] **Step 3: Implementar** as funções acima em `src/lib/money.js`.
- [ ] **Step 4: Rodar** o mesmo comando — esperado: PASSA.
- [ ] **Step 5: Commit** `feat: dinheiro em centavos e validação de valor positivo`.

---

### Task 2: Regras do ciclo do cartão (itens 9, 13, 22)

**Files:**
- Modify: `src/lib/cards.js`
- Modify: `src/dataConfig.js` (remover `statementMonthForPurchase`, `daysInMonth`, `statementDueDate` e `buildCardStatementTransactions`, e a chamada em `migrateData`; o corte `"2026-11"` sai daqui)
- Test: `src/lib/cards.test.js` (reescrever; o export antigo `statementMonthForInstallment` deixa de existir)

**Interfaces:**
- Consumes: `addMonths` de `./dates`; `toCents`, `fromCents`, `splitInstallments` de `./money`.
- Produces (em `src/lib/cards.js`):
  - `statementMonthForPurchase(purchaseDate: string, closingDay: number): string | null` — mês `AAAA-MM` da fatura; dia da compra `> closingDay` vai para o mês seguinte; data inválida dá `null`.
  - `statementDueDate(month: string, closingDay: number, dueDay: number): string` — `AAAA-MM-DD`; se `dueDay <= closingDay` o mês é `addMonths(month, 1)`; o dia é limitado ao último dia do mês; `dueDay` ausente vale 10.
  - `purchaseInstallments(purchase, card): Array<{ index: number, month: string, amountCents: number }>` — `[]` se data inválida ou total `<= 0`; parcelas por `splitInstallments`.
  - `installmentsForCardMonth(cardPurchases, card, month): Array<{ id, description, amount, number, of, purchase }>` — mesmo formato de hoje (`amount` em reais), agora respeitando o fechamento.
  - `cardStatementStartMonth(data): string` — `data.settings.cardStatementStartMonth` se casar com `^\d{4}-\d{2}$`, senão `"2026-11"`.
  - `defaultPurchaseDate(month: string, today?: string): string` — `today` se `today.slice(0, 7) === month`, senão `${month}-01`; `today` padrão é `todayStr()`.

- [ ] **Step 1: Escrever os testes que falham** em `src/lib/cards.test.js`:
  - fechamento 10: compra em `2026-11-10` → `"2026-11"`; em `2026-11-11` → `"2026-12"`; em `2026-12-28` com fechamento 31 → `"2026-12"`; data `"lixo"` → `null`.
  - `statementDueDate("2026-11", 10, 15)` → `"2026-11-15"`; `("2026-11", 25, 5)` → `"2026-12-05"`; `("2026-12", 25, 5)` → `"2027-01-05"`; `("2027-01", 5, 31)` → `"2027-01-31"` e `("2027-02", 5, 31)` → `"2027-02-28"`; fechamento igual ao vencimento (10 e 10) vence no mês seguinte.
  - `purchaseInstallments` de R$ 100,00 em 3x, compra `2026-12-05`, fechamento 10 → meses `["2026-12","2027-01","2027-02"]` e centavos `[3333, 3333, 3334]`.
  - `installmentsForCardMonth` devolve a parcela `number 2 of 3` em `2027-01` com `amount 33.33`, e `[]` em outro mês.
  - `cardStatementStartMonth({})` → `"2026-11"`; com `settings` válido devolve o valor; com `"abc"` volta ao padrão.
  - `defaultPurchaseDate("2026-12", "2026-12-09")` → `"2026-12-09"`; `("2026-11", "2026-12-09")` → `"2026-11-01"`.
- [ ] **Step 2: Rodar** `npx vitest run src/lib/cards.test.js` — esperado: FALHA.
- [ ] **Step 3: Implementar** as funções em `src/lib/cards.js` e remover da `dataConfig.js` o que foi listado em **Files**. `migrateData` passa a manter só os lançamentos manuais em `next.transactions` até a T3 (onde as faturas voltam derivadas).
- [ ] **Step 4: Rodar** `npm test` — esperado: tudo passa, exceto testes que dependiam de fatura gravada (ajustar o fixture, ver T3).
- [ ] **Step 5: Commit** `feat: ciclo do cartão com fechamento, vencimento no mês certo e corte configurável`.

---

### Task 3: Fatura derivada e pago em um só lugar (itens 10, 13)

**Files:**
- Modify: `src/lib/cards.js`, `src/dataConfig.js`, `src/App.jsx`, `src/screens/TransactionsTab.jsx`, `src/screens/CardsTab.jsx`
- Test: `src/lib/cards.test.js`, `src/dataConfig.test.js` (novo), `src/screens/screens.test.jsx`

**Interfaces:**
- Consumes: `cardStatementStartMonth`, `purchaseInstallments`, `statementDueDate` (T2); `sumMoney`-style soma em centavos (T1).
- Produces:
  - `buildCardStatements(data): Transaction[]` (em `lib/cards.js`) — uma linha por cartão (perfil `p1` ou `p2`, **ativo ou arquivado**) e mês `>= cardStatementStartMonth(data)`. Campos: `id: "card-statement-<cardId>-<mês>"`, `profileKey`, `direction: "out"`, `description: "Cartão de Crédito • <nome>"`, `category: "Fatura de Cartão"`, `categoryId: null`, `amount` (reais, soma em centavos), `date: statementDueDate(...)`, `status: paidStatements["<cardId>-<mês>"] ? "paid" : "pending"`, `bank`, `accountId: null`, `cardId`, `statementMonth`, `isCardStatement: true`.
  - `withCardStatements(data)` — `{ ...data, transactions: [...manuais, ...buildCardStatements(data)] }`, onde manuais são os que não têm `isCardStatement`.
  - `toggleStatementPaid(data, cardId: string, month: string)` — devolve novo `data` com `paidStatements["<cardId>-<mês>"]` alternado (remove a chave ao desmarcar).
  - `DEFAULT_STATE.settings = { cardStatementStartMonth: "2026-11" }`.

- [ ] **Step 1: Escrever os testes que falham:**
  - `dataConfig.test.js`: `migrateData` com um lançamento de fatura gravado como `status: "paid"` (e `paidStatements` vazio) → `paidStatements["<cardId>-<mês>"]` fica `true`; com `paidStatements` marcado e lançamento `pending` → continua marcado; `migrateData(...).transactions` não contém `isCardStatement`; `settings.cardStatementStartMonth` vale `"2026-11"` quando ausente e respeita o valor existente.
  - `cards.test.js`: `buildCardStatements` junta duas compras do mesmo cartão e mês em **uma** linha com a soma exata; cartão com `active: false` ainda gera a fatura; mês anterior ao corte não gera; `status` reflete `paidStatements`; `toggleStatementPaid` aplicado duas vezes volta ao estado original.
  - `cards.test.js` (regressão, "totais conferem com os atuais"): com dados no formato atual — compras com `purchaseDate` no dia 1, cartão com `dueDay > closingDay` e corte `2026-11` — `buildCardStatements` devolve, para cada cartão e mês, o mesmo `amount`, a mesma `date` e o mesmo `id` que o algoritmo antigo (valores esperados escritos à mão no teste: R$ 100,00 em 3x a partir de `2026-11-01`, fechamento 10, vencimento 15 → `2026-11-15`, `2026-12-15`, `2027-01-15` com `33.33`, `33.33`, `33.34`).
  - `screens.test.jsx`: com `togglePaidStatement` espiado, clicar no botão de status de uma linha de fatura em `TransactionsTab` chama `togglePaidStatement(cardId, statementMonth)` e **não** chama `updateItem`; a linha de fatura não mostra botão de excluir; a mesma fatura em `CardsTab` e em `TransactionsTab` mostra "paga" quando `paidStatements` tem a chave.
- [ ] **Step 2: Rodar** `npx vitest run src/lib/cards.test.js src/dataConfig.test.js src/screens/screens.test.jsx` — esperado: FALHA.
- [ ] **Step 3: Implementar:**
  - `migrateData`: absorve o status `paid` das faturas gravadas em `paidStatements`, grava só os manuais em `next.transactions`, e preenche `next.settings = { ...DEFAULT_STATE.settings, ...(base.settings || {}) }`.
  - `App.jsx`: `const viewData = useMemo(() => (data && data.profiles ? withCardStatements(data) : data), [data])` (antes do `return` antecipado, para não quebrar a ordem dos hooks); `Dashboard`, `TransactionsTab`, `CardsTab` e `InvestmentsTab` recebem `viewData`; `SettingsTab` e `ModalRouter` continuam com `data`. O `togglePaidStatement` do App usa `setData((prev) => toggleStatementPaid(prev, cardId, m))` e também vai para `TransactionsTab`.
  - `TransactionsTab`: para linhas `isCardStatement`, o botão de status chama `togglePaidStatement(t.cardId, t.statementMonth)`, o clique na linha não abre o modal de edição e o botão de excluir não aparece (dica: "Gerada pelos cartões").
- [ ] **Step 4: Rodar** os mesmos testes e depois `npm test` — esperado: PASSA.
- [ ] **Step 5: Commit** `feat: faturas derivadas dos cartões com pago em fonte única`.

---

### Task 4: Data da compra e aviso de exclusão (item 9)

**Files:**
- Modify: `src/forms/CardPurchaseForm.jsx`, `src/screens/CardsTab.jsx`, `src/App.jsx` (passar `showToast` ao `CardsTab`)
- Test: `src/forms/forms.test.jsx`, `src/screens/screens.test.jsx`

**Interfaces:**
- Consumes: `statementMonthForPurchase`, `defaultPurchaseDate` (T2); `fmtMonthLabel`.
- Produces: `CardPurchaseForm` com campo `<input type="date">` "Data da compra"; `CardsTab` aceita a prop `showToast`.

- [ ] **Step 1: Escrever os testes que falham:**
  - formulário novo com `month="2026-11"` (mês atual simulado ≠) abre com a data `2026-11-01`; editar uma compra com `purchaseDate: "2026-09-14"` **mantém** `2026-09-14` ao salvar mesmo com `month="2026-12"`; compra de `2026-11-20` em cartão que fecha dia 10 grava `purchaseDate: "2026-11-20"` e o aviso diz `Compra lançada na fatura de dez/2026` (usar o texto exato de `fmtMonthLabel("2026-12")`).
  - `CardsTab`: excluir cartão ou compra confirma, chama `removeItem` **e** `showToast`, sem erro no console.
  - O card mostra "Fecha dia X · vence dia Y".
  - Cartão com `closingDay === 1` (o padrão de quem nunca ajustou) mostra o aviso "Fecha dia 1 — confira o dia de fechamento", porque agora uma compra com data depois do dia 1 vai para a fatura seguinte.
- [ ] **Step 2: Rodar** `npx vitest run src/forms src/screens` — esperado: FALHA.
- [ ] **Step 3: Implementar:** estado `purchaseDate` (inicial `editing?.purchaseDate || defaultPurchaseDate(month)`), validação `^\d{4}-\d{2}-\d{2}$`, `purchaseDate` real no objeto salvo (no lugar de `month + "-01"`); `CardsTab` recebe `showToast`; linha de ciclo no card e o aviso para `closingDay === 1`.
- [ ] **Step 4: Rodar** `npm test` — esperado: PASSA.
- [ ] **Step 5: Commit** `fix: compra de cartão com data própria e aviso ao excluir`.

---

### Task 5: Arquivar ou excluir cartão, igual nos dois lugares (item 11)

**Files:**
- Create: `src/components/CardRemoveDialog.jsx`
- Modify: `src/lib/cards.js`, `src/screens/CardsTab.jsx`, `src/SettingsCenter.jsx` (função `deleteCard` e o botão de lixeira), `src/App.jsx` (passar `setData` ao `CardsTab`)
- Test: `src/lib/cards.test.js`, `src/a11y-and-confirm.test.jsx`, `src/screens/screens.test.jsx`

**Interfaces:**
- Consumes: componentes `Modal`, `Btn` de `components/ui`.
- Produces:
  - `setCardActive(data, cardId: string, active: boolean)` — novo `data` com o cartão ativado ou arquivado.
  - `deleteCardWithPurchases(data, cardId: string)` — remove o cartão, as compras dele e as chaves `"<cardId>-..."` de `paidStatements`.
  - `CardRemoveDialog({ card, purchaseCount, onArchive, onReactivate, onDeleteForever, onClose })` — cartão ativo oferece "Arquivar (recomendado)" e "Excluir de vez (remove N compras)"; arquivado oferece "Reativar" e "Excluir de vez".

- [ ] **Step 1: Escrever os testes que falham:**
  - `setCardActive` não mexe em compras nem em faturas; `deleteCardWithPurchases` remove cartão, compras e chaves pagas dele e **só** dele.
  - `CardsTab` e a lista de Ajustes, cada um com seu clique na lixeira, mostram o mesmo diálogo, e as duas rotas dão o **mesmo** `data` final para "Arquivar" e para "Excluir de vez" (aplicar o reducer capturado de `setData` nos dois e comparar com `toEqual`).
  - Cartão arquivado: some das opções de `CardPurchaseForm`, aparece em "Arquivados (1)" no `CardsTab` com "Reativar", e a fatura antiga dele ainda aparece em `buildCardStatements`.
- [ ] **Step 2: Rodar** `npx vitest run src` — esperado: FALHA.
- [ ] **Step 3: Implementar:** reducers em `lib/cards.js`; o diálogo; `CardsTab` com seção recolhível "Arquivados (n)"; Ajustes usa o mesmo diálogo no lugar do `window.confirm` e marca "(arquivado)" no nome; `CardsTab` filtra `active !== false` na lista principal.
- [ ] **Step 4: Rodar** `npm test` — esperado: PASSA.
- [ ] **Step 5: Commit** `feat: arquivar ou excluir cartão com o mesmo comportamento em Cartões e Ajustes`.

---

### Task 6: Patrimônio por perfil (item 12)

**Files:**
- Modify: `src/lib/investments.js`, `src/screens/InvestmentsTab.jsx`
- Test: `src/lib/investments.test.js`, `src/screens/screens.test.jsx`

**Interfaces:**
- Consumes: `getInvestmentSummary(data, profileKey)`; `sumMoney`.
- Produces:
  - `recordNetWorthSnapshot(data, month: string): Array<{ month, total, byProfile: { p1: number, p2: number } }>` — histórico novo com a entrada do mês substituída ou inserida, ordenado por mês; `byProfile` vem sempre de `getInvestmentSummary(data, "p1"|"p2").market` (independe do filtro); `total` é a soma em centavos.
  - `netWorthSeries(history, profileFilter: "all" | "p1" | "p2" | "p3"): Array<{ month, total }>` — `"all"`: usa `total`; `"p1"`/`"p2"`: só entradas com `byProfile`, usando o valor do perfil; `"p3"`: `[]`.

- [ ] **Step 1: Escrever os testes que falham:** com Felipe 1000 e Sara 500 de mercado, `recordNetWorthSnapshot` dá `total 1500` e `byProfile {p1:1000, p2:500}`; registrar o mesmo mês duas vezes não duplica; entrada antiga `{month, total: 900}` aparece em `netWorthSeries(h, "all")` e **não** aparece em `"p1"`; `InvestmentsTab` com filtro `p1` registra `total` do casal (não de Felipe) e o gráfico desse filtro mostra só o valor de Felipe.
- [ ] **Step 2: Rodar** `npx vitest run src/lib/investments.test.js src/screens` — esperado: FALHA.
- [ ] **Step 3: Implementar** as duas funções e trocar `handleRecordSnapshot` e a série do gráfico para usá-las.
- [ ] **Step 4: Rodar** `npm test` — esperado: PASSA.
- [ ] **Step 5: Commit** `feat: histórico de patrimônio guarda o valor de cada perfil`.

---

### Task 7: Mês de corte nos Ajustes (item 13)

**Files:**
- Modify: `src/SettingsCenter.jsx` (contexto `cards`)
- Test: `src/settings.test.jsx`

**Interfaces:**
- Consumes: `cardStatementStartMonth` (T2); `setData` de Ajustes.
- Produces: bloco "Faturas automáticas" com `<input type="month" aria-label="Mês de início das faturas automáticas">`.

- [ ] **Step 1: Escrever os testes que falham:** o campo abre com `2026-11`; mudar para `2026-09` chama `setData` e deixa `settings.cardStatementStartMonth === "2026-09"` (aplicando o reducer capturado); valor vazio ou inválido não grava; o texto explica "Antes deste mês, lance as faturas manualmente."
- [ ] **Step 2: Rodar** `npx vitest run src/settings.test.jsx` — esperado: FALHA.
- [ ] **Step 3: Implementar** o bloco no contexto de cartões, gravando só se o valor casar com `^\d{4}-\d{2}$`.
- [ ] **Step 4: Rodar** `npm test` — esperado: PASSA.
- [ ] **Step 5: Commit** `feat: mês de início das faturas automáticas configurável`.

---

### Task 8: Somas em centavos e novo nome do painel (itens 14, 15)

**Files:**
- Modify: `src/screens/Dashboard.jsx`, `src/screens/TransactionsTab.jsx`, `src/lib/investments.js`
- Test: `src/screens/dashboard-balance.test.jsx`, `src/lib/investments.test.js`, `src/screens/screens.test.jsx`

**Interfaces:**
- Consumes: `sumMoney`, `addMoney` (T1).
- Produces: nenhuma função nova; todas as somas de valores passam a usar `sumMoney`/`addMoney` (os `reduce` com `+ Number(...)` e os acumuladores de `catMap`, `bankMap` e do saldo por perfil). O painel passa a se chamar "Movimento do mês por conta".

- [ ] **Step 1: Escrever os testes que falham:** 10 lançamentos de R$ 0,10 no mês somam exatamente `R$ 1,00` no total de despesas do `Dashboard`; o saldo real com base inicial `0,1` e entrada `0,2` é `R$ 0,30`; `getInvestmentSummary` com ativos 0,1 e 0,2 tem `invested === 0.3`; o `Dashboard` mostra o texto "Movimento do mês por conta" e não mostra "Bancos e Contas".
- [ ] **Step 2: Rodar** `npx vitest run src/screens src/lib/investments.test.js` — esperado: FALHA.
- [ ] **Step 3: Implementar** a troca em todas as somas de `Dashboard.jsx`, `TransactionsTab.jsx` e `getInvestmentSummary`, e o novo texto. Conferir com `grep -n "reduce(" src/screens/Dashboard.jsx src/screens/TransactionsTab.jsx src/lib/investments.js` que nenhuma soma de dinheiro ficou de fora.
- [ ] **Step 4: Rodar** `npm test` — esperado: PASSA.
- [ ] **Step 5: Commit** `fix: somas em centavos e painel "Movimento do mês por conta"`.

---

### Task 9: Valores inválidos barrados nos formulários (item 14) e conferência final

**Files:**
- Modify: `src/forms/TransactionForm.jsx`, `src/forms/CardPurchaseForm.jsx`, `src/forms/GoalForm.jsx`, `src/forms/GoalAdjustForm.jsx`, `src/forms/InvestmentForm.jsx`
- Test: `src/forms/forms.test.jsx`

**Interfaces:**
- Consumes: `parsePositiveMoney` (T1).
- Produces: nenhuma função nova. Regras: valor do lançamento, total da compra, meta-alvo, valor guardado/retirado e valor investido exigem `> 0`; valor de mercado e valor atual da meta aceitam `0`; parcelas é inteiro de 1 a 99 (`Math.floor`, fora disso vira 1). Valor inválido mostra `showToast("Informe um valor maior que zero")` e **não** chama `addItem`/`updateItem`.

- [ ] **Step 1: Escrever os testes que falham**, um por formulário, com valores `""`, `"0"`, `"-5"` e `"abc"` (nenhum grava, `showToast` é chamado) e um valor válido `"12.5"` (grava `12.5`); `CardPurchaseForm` com parcelas `"2.5"` grava `2`; `GoalAdjustForm` com `"-10"` não altera a meta.
- [ ] **Step 2: Rodar** `npx vitest run src/forms` — esperado: FALHA.
- [ ] **Step 3: Implementar** a validação com `parsePositiveMoney` em cada formulário e gravar o número já arredondado.
- [ ] **Step 4: Verificação final da fase** (cada comando com saída esperada):
  - `npm ci && npm test` → todos os arquivos passam, no Node 22 e no Node 20.
  - `npm run build` → "built in".
  - `git grep -h "setDoc(\|getDoc(\|onSnapshot(\|shared_state" -- src ':!*.test.*' | wc -l` → `18`.
  - Abrir o app compilado no Chromium (como na fase 1), entrar com o PIN e passar por PIN, Início, Lançamentos, Cartões, Investimentos e Ajustes: sem erro no console. **Não digitar nem salvar nada**: o app lê os dados reais.
- [ ] **Step 5: Commit** `fix: recusar valores vazios, zero ou negativos nos formulários`; depois enviar a branch com `git push -u origin <branch>`.

Nota para o PR: abrir com **base na branch da fase 1** enquanto o `projetos-sc/FluxoSaraeFelipe#5` não for mesclado; depois trocar a base para `main`.
