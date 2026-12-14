# Pagamento parcial da fatura do cartão — Plano de implementação

> **Para quem for executar:** use superpowers:executing-plans (direto) ou superpowers:subagent-driven-development. Os passos usam caixas `- [ ]`.

**Goal:** registrar vários pagamentos (valor + data) numa fatura de cartão, mostrar "Pago / Falta" e fazer o resto cair no vencimento.

**Architecture:** uma lista nova `statementPayments` (`{ id, cardId, month, date, amount }`, em reais no app e em centavos na nuvem) entra no estado e no esquema da nuvem. `buildCardStatements` (src/lib/cards.js) passa a derivar uma linha **paga** por pagamento, na data dele, e uma linha **pendente** com o resto no vencimento. Cartões e Lançamentos ganham os botões e o modal. `paidStatements` continua e vale como "tudo pago no vencimento".

**Tech Stack:** React 18, Vite 5, Vitest 2 + jsdom, Firebase 13.5.0 (emulador do Firestore nos testes `*.emu.test.js`).

**Spec:** `docs/superpowers/specs/2026-12-12-pagamento-parcial-fatura-design.md`

## Global Constraints

- Dinheiro sempre em centavos inteiros nas contas (`toCents`/`fromCents`/`parsePositiveMoney` de `src/lib/money.js`); nunca somar reais com `+`.
- Texto da interface em português; erros curtos, sem mensagem crua do Firebase.
- O repositório é PÚBLICO: nenhum e-mail, dado ou valor reais em arquivos, testes, commits ou PR (e-mails de teste só `@exemplo.test`).
- `paidStatements` (mapa `${cardId}-${month}`) não muda de formato. Fatura já marcada como paga fica como está.
- Pagamento maior que o que falta é recusado. Não entram "dividir antes" nem juros.
- Todo commit termina com as duas linhas:
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e `Claude-Session: https://claude.ai/code/session_01Jux6XbXmx9icutWjV9wm44`.
- Não abrir PR e não mesclar sem pedido do usuário.

## Review Focus

1. Valor zero, negativo ou com mais de 2 casas decimais no pagamento → recusado com mensagem (não arredonda calado).
2. Data vazia ou inválida (`2026-02-31`, texto) → recusada.
3. Compra editada ou apagada depois dos pagamentos, de modo que a soma paga passe do total → aparece "Pago a mais", sem linha pendente e sem quebrar.
4. Excluir o cartão apaga também os pagamentos dele (nada órfão, nem na nuvem).
5. Fatura com `paidStatements` verdadeiro e pagamentos juntos → vale só o "pago no vencimento", sem contar duas vezes no saldo.

---

## File Structure

- `src/dataConfig.js` — `DEFAULT_STATE.statementPayments`, saneamento em `migrateData`.
- `src/lib/store/schema.js` — novo tipo de lista na nuvem.
- `src/lib/cards.js` — regra das faturas e funções novas.
- `src/forms/StatementPaymentForm.jsx` (novo) — modal "Pagar parte / Pagar o resto".
- `src/forms/ModalRouter.jsx` — tipo `statementPayment`.
- `src/screens/CardsTab.jsx`, `src/screens/TransactionsTab.jsx` — interface.
- Testes ao lado de cada arquivo; `src/lib/store/store.emu.test.js` (ou o `*.emu.test.js` de migração existente) para a nuvem.

---

### Task 1: Dado novo no estado e na nuvem

**Files:**
- Modify: `src/dataConfig.js` (`DEFAULT_STATE`, `migrateData`), `src/lib/store/schema.js` (`KINDS`)
- Modify: todo lugar de persistência que enumera `cardPurchases` (rode `grep -rn "cardPurchases" src --include=*.js --include=*.jsx | grep -v test` e acrescente a lista nova onde as listas são copiadas, exportadas, restauradas ou migradas, por ex. `clonePersistedData` em `src/lib/localBackup.js`)
- Test: `src/lib/cards.test.js` ou `src/dataConfig.test.js` (o que já testa `migrateData`), `src/lib/store/schema.test.js`

**Interfaces:**
- Produces: `data.statementPayments: Array<{ id: string, cardId: string, month: "AAAA-MM", date: "AAAA-MM-DD", amount: number }>`; `KINDS.statementPayments = { key: "id", money: ["amount"] }` (id de documento `list-statementPayments`).

- [ ] **Step 1: testes que falham** — `migrateData({})` devolve `statementPayments: []`; lista que não é array vira `[]`; itens sem `id`, `cardId`, `month`/`date` válidos ou com `amount` não positivo são descartados; ida e volta `toDocs` → `fromDocs` mantém um pagamento de `12.34` como `12.34` (gravado como 1234 centavos).
- [ ] **Step 2: rodar** `npx vitest run src/lib src/dataConfig` — esperado: FAIL.
- [ ] **Step 3: implementar** `statementPayments: []` em `DEFAULT_STATE`; em `migrateData` normalizar a lista como as outras (arrays, itens válidos, `amount` via `fromCents(toCents(x))`); acrescentar o tipo em `KINDS`; propagar nos pontos achados no grep.
- [ ] **Step 4: rodar** `npm test` — esperado: tudo passa.
- [ ] **Step 5: commit** `feat: lista statementPayments no estado e na nuvem`.

### Task 2: Regra das faturas com pagamentos

**Files:**
- Modify: `src/lib/cards.js`
- Test: `src/lib/cards.test.js`

**Interfaces:**
- Produces:
  - `statementPaymentsFor(data, cardId, month): payment[]` — ordenados por `date` e depois `id`.
  - `statementSummary(data, cardId, month): { totalCents, paidCents, remainingCents, overpaidCents, legacyPaid, payments }` — `legacyPaid` = `paidStatements[card-month]`; com `legacyPaid`, `remainingCents = 0`, `overpaidCents = 0` e `paidCents = totalCents`.
  - `validateStatementPayment(data, { cardId, month, date, amount, ignoreId }): { ok: true, amount } | { ok: false, error }` — usa `parsePositiveMoney`, exige data `AAAA-MM-DD` real e `amount <= restante` (restante calculado sem o pagamento `ignoreId`); mensagens em português ("Valor inválido", "Data inválida", "O valor passa do que falta na fatura (R$ X)").
  - `buildCardStatements` — sem pagamentos e sem `legacyPaid`: igual a hoje. Com pagamentos e sem `legacyPaid`: uma linha `{ id: "card-payment-<paymentId>", status: "paid", date: p.date, amount: p.amount, isCardStatement: true, isStatementPayment: true, paymentId, cardId, statementMonth, description: "Pagamento de fatura • <cartão>", direction: "out", category: "Fatura de Cartão", profileKey, bank }` por pagamento, e a linha pendente `card-statement-<card>-<month>` com `amount = restante` só se `remainingCents > 0` (campo extra `hasPayments: true`). Meses com pagamentos mas sem compras (total 0) também geram as linhas de pagamento.
  - `deleteCardWithPurchases` também remove `statementPayments` do cartão.

- [ ] **Step 1: testes que falham** (valores em reais de exemplo): fatura 1000 sem pagamento = 1 linha pendente 1000; com pagamentos 400 (dia 10) e 100 → linhas pagas 400 e 100 nas datas deles + pendente 500 no vencimento; pagamentos somando 1000 → sem linha pendente; pagamentos somando 1100 → `overpaidCents = 10000`, sem pendente; `legacyPaid` + pagamento → 1 linha paga de 1000 no vencimento e nada mais; mês só com pagamentos (compras apagadas); `validateStatementPayment` recusa 0, -5, `"10.005"`, `"abc"`, data `"2026-02-31"`, valor acima do restante, e aceita o restante exato e a edição do próprio pagamento (`ignoreId`); `deleteCardWithPurchases` apaga os pagamentos do cartão e preserva os de outro cartão; soma em centavos sem erro de ponto flutuante (3 × 0,10 + 0,70 = 1,00).
- [ ] **Step 2: rodar** `npx vitest run src/lib/cards.test.js` — esperado: FAIL.
- [ ] **Step 3: implementar** as funções acima em `src/lib/cards.js`, calculando o total por mês a partir dos mesmos `cents` já usados por `buildCardStatements` (extrair uma função interna `monthTotals(data, card)` para as duas usarem).
- [ ] **Step 4: rodar** `npm test` — esperado: passa.
- [ ] **Step 5: commit** `feat: pagamentos parciais na regra das faturas`.

### Task 3: Modal de pagamento

**Files:**
- Create: `src/forms/StatementPaymentForm.jsx`
- Modify: `src/forms/ModalRouter.jsx`
- Test: `src/statement-payment.test.jsx`

**Interfaces:**
- Consumes: `statementSummary`, `validateStatementPayment` (Task 2); padrão de `CardPurchaseForm.jsx` (`Modal`, `Field`, `Btn`, `inputCls`, `inputStyle`, `showToast`).
- Produces: `modal = { type: "statementPayment", cardId, month, item? }`; `<StatementPaymentForm modal onClose data addItem updateItem showToast />`. Campos: "Valor (R$)" (padrão: o que falta; ao editar, o valor do pagamento) e "Data do pagamento" (padrão: hoje por `todayStr()`). Botão "Registrar pagamento" (ou "Salvar" ao editar). Chama `addItem("statementPayments", { cardId, month, date, amount })` ou `updateItem("statementPayments", item.id, {...})` e `showToast`. Em erro, mostra a mensagem da validação e não grava.

- [ ] **Step 1: testes que falham** — abre com valor = restante e data de hoje; mudar valor e data e salvar chama `addItem` com esses valores; valor acima do restante mostra o erro e não chama `addItem`; editar chama `updateItem` e a validação ignora o próprio pagamento; data inválida recusada.
- [ ] **Step 2: rodar** `npx vitest run src/statement-payment.test.jsx` — esperado: FAIL.
- [ ] **Step 3: implementar** o formulário e a rota em `ModalRouter.jsx` (passando `data`, `addItem`, `updateItem`, `showToast`).
- [ ] **Step 4: rodar** `npm test` — passa.
- [ ] **Step 5: commit** `feat: modal para registrar pagamento de fatura`.

### Task 4: Tela Cartões

**Files:**
- Modify: `src/screens/CardsTab.jsx`
- Test: `src/cards-tab-payments.test.jsx`

**Interfaces:**
- Consumes: `statementSummary` (Task 2), modal `statementPayment` (Task 3), `removeItem` e `setModal` já recebidos pela tela (ou acrescentar como props vindas de `App.jsx`: `removeItem`).
- Produces: em cada cartão, abaixo do total da fatura: lista dos pagamentos (data `dd/mm`, valor, ícones de editar e excluir com confirmação no mesmo padrão de `setConfirmDeletePurchaseId`), a linha "Pago R$ X · Falta R$ Y" (ou "Pago a mais R$ Z"), e os botões "Pagar parte" e "Pagar o resto" (este só com restante > 0; abre o modal com o restante). "Marcar como paga" continua só quando a fatura não tem pagamentos; com `legacyPaid` mostra "Fatura Paga" como hoje.

- [ ] **Step 1: testes que falham** — fatura sem pagamentos: igual a hoje; com pagamento 400 de 1000: mostra "Pago" e "Falta" certos e os dois botões; "Pagar o resto" abre o modal com 600; pagamentos acima do total: "Pago a mais" e sem "Pagar o resto"; excluir pede confirmação e chama `removeItem("statementPayments", id)`; fatura `legacyPaid` mostra "Fatura Paga" e nenhum botão de pagar.
- [ ] **Step 2: rodar** `npx vitest run src/cards-tab-payments.test.jsx` — esperado: FAIL.
- [ ] **Step 3: implementar** na tela; `App.jsx` passa `removeItem` se ainda não passar.
- [ ] **Step 4: rodar** `npm test` — passa.
- [ ] **Step 5: commit** `feat: pagar parte e pagar o resto na tela Cartões`.

### Task 5: Tela Lançamentos

**Files:**
- Modify: `src/screens/TransactionsTab.jsx`
- Test: `src/transactions-tab-payments.test.jsx`

**Interfaces:**
- Consumes: linhas derivadas da Task 2 (`isStatementPayment`, `hasPayments`, `paymentId`).
- Produces: o selo de uma linha `isStatementPayment` não alterna (mostra "Pago", `title` "Pagamento de fatura; edite em Cartões"); o da linha pendente com `hasPayments` abre `setModal({ type: "statementPayment", cardId: t.cardId, month: t.statementMonth })`; o da linha de fatura sem pagamentos continua chamando `togglePaidStatement`.

- [ ] **Step 1: testes que falham** — clique no selo de pagamento não chama `togglePaidStatement` nem `updateItem`; clique no selo pendente com `hasPayments` chama `setModal` com o tipo e os ids certos; fatura sem pagamentos mantém o comportamento atual.
- [ ] **Step 2: rodar** o arquivo de teste — esperado: FAIL.
- [ ] **Step 3: implementar** no `onClick` do selo (ramo `t.isCardStatement`).
- [ ] **Step 4: rodar** `npm test` — passa.
- [ ] **Step 5: commit** `feat: selo de fatura com pagamentos em Lançamentos`.

### Task 6: Verificação completa na nuvem e fechamento

**Files:**
- Modify: o teste de emulador existente da migração/ida e volta (`src/lib/store/*.emu.test.js`)

- [ ] **Step 1: teste de emulador** — dados com 2 pagamentos migram do formato antigo para o novo, voltam idênticos (valores em centavos exatos) e a leitura do documento `list-statementPayments` traz os dois itens; excluir o cartão remove os pagamentos também na nuvem.
- [ ] **Step 2: rodar tudo** — `npm test`, `npm run build` e `npm run test:emulator` (Node 24, emulador do Firestore); esperado: tudo passa.
- [ ] **Step 3: conferir** que nenhum e-mail real do casal aparece em arquivos novos (buscar o endereço completo de cada um, fora do `firestore.rules`); esperado: sem resultados.
- [ ] **Step 4: commit** `test: pagamentos de fatura no emulador` e `git push -u origin <branch>`; conferir com `git ls-remote origin refs/heads/<branch>`.
