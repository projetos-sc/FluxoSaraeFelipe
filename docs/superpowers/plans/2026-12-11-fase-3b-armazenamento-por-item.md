# Fase 3B: armazenamento por item (sem limite de 1 MB, sem "eco") — Plano de implementação

> **Para quem executa:** REQUIRED SUB-SKILL: use superpowers:subagent-driven-development (recomendado para a Etapa B) ou superpowers:executing-plans. Os passos usam caixas `- [ ]`.

**Objetivo:** trocar o documento único `shared_state` (limite de 1 MB, gravação do estado inteiro, "eco" do próprio salvamento) por documentos pequenos gravados item a item, com migração conferida, cache local, "Desfazer" e valores em centavos, sem nunca apagar o documento antigo.

**Arquitetura:** o estado em memória (`data`, com listas e catálogos) **não muda de formato**; uma camada nova (`src/lib/store/`) converte `data` em documentos Firestore (`toDocs`/`fromDocs`), calcula só o que mudou (`diffDocs`) e grava só isso, e aplica mudanças remotas por documento (`docChanges`), ignorando o eco local. Lançamentos ficam em **blocos mensais** (`tx-AAAA-MM`) com um mapa `items.<id>`; cada alteração é uma escrita de **um campo** (`items.<id>`), então dois aparelhos editando itens diferentes do mesmo mês não se sobrescrevem. A migração roda **por clique**, depois de simulada, e só grava o marcador `meta` quando os totais conferem.

**Stack:** React 18, Firebase 10.8 (Firestore; o upgrade fica na 3C), Vitest 2 + jsdom 25, Node 20.

**Spec:** `docs/superpowers/specs/2026-12-10-plano-melhorias-design.md` (Fase 3, itens 3, 4, 6, 14 e "Proteção dos dados reais").

## Global Constraints

- O repositório é **público**: nenhum e-mail, backup ou dado financeiro em arquivo, teste, commit ou descrição de PR. Dados de teste usam `exemplo.test`.
- O documento antigo `artifacts/fluxo-casal-producao/public/data/finances/shared_state` **nunca é apagado nem alterado** pela migração.
- Dados novos em `artifacts/{appId}/public/data/v2/{docId}` (as regras atuais, `artifacts/{appId}/**`, já cobrem; **nenhuma mudança de regras**).
- Valores em dinheiro gravados em **centavos inteiros**; o app continua usando reais (`number`) em memória. Conversão só em `schema.js`, usando `toCents`/`fromCents` de `src/lib/money.js`.
- Plano gratuito (Spark): sem Cloud Functions; no máximo ~60 documentos lidos por abertura do app.
- Firebase fica em 10.8 (upgrade na 3C). Node 20 no CI. Textos em pt-BR.
- Cada etapa termina com `npm test` verde nos Node 22 e 20 e `npm run build`. A Etapa A **não altera como o app grava hoje**.
- Commits terminam com as duas linhas `Co-Authored-By`/`Claude-Session` combinadas; sem PR sem o pedido do usuário; nunca mexer na `main`.

## Review Focus

- Item **sem `id`**, com `id` repetido ou lançamento com **data inválida**: a migração **recusa** (relatório com o motivo) em vez de descartar o item em silêncio (T1, T4).
- Valor com **mais de 2 casas** (ex.: `10.005`): arredondar mudaria o dado; a migração acusa no relatório e **não segue** sem decisão (T1, T4).
- **Dois aparelhos** editam itens diferentes do mesmo mês ao mesmo tempo: os dois permanecem; o mesmo item: vale o último (T2, T6).
- App **abre sem rede e sem cache**: nunca migra, nunca trata "vazio" como verdade, mostra "Não foi possível carregar" (T6).
- **Apagar todos** os itens de uma lista não é erro nem bloqueio; **Desfazer** devolve só o que foi apagado e não desfaz edições de outra pessoa (T3, T8).

---

## Etapa A — camada de armazenamento + simulação (não muda o que o app grava)

### Task 1: Esquema, centavos e conversão (`src/lib/store/schema.js`)

**Files:**
- Create: `src/lib/store/schema.js`
- Test: `src/lib/store/schema.test.js`

**Interfaces:**
- Produces:
  - `KINDS`: registro por lista: `{ key: "id" | "month", bucket?: "month", money: string[] }` para `transactions` (bucket por mês de `date`, money `["amount"]`), `cards`, `cardPurchases` (`["totalAmount"]`), `investments` (`["investedAmount","marketValue"]`), `goals` (`["targetAmount","currentAmount"]`), `netWorthHistory` (key `month`, money `["total","byProfile.p1","byProfile.p2","byProfile.p3"]`), e os catálogos (`incomeCategoryCatalog`, `expenseCategoryCatalog`, `financialInstitutions`, `accounts`, `cardBrands`, `investmentCategoryCatalog`, `investmentInstitutions`, `goalCategoryCatalog`).
  - `CORE_FIELDS`: `profiles`, `initialBalances` (dinheiro, centavos), `settings`, `paidStatements`, `lastAutoBackup` e as listas de texto antigas (`incomeCategories`, `expenseCategories`, `banks`, `investmentCategories`, `goalCategories`).
  - `type StoreDocs = Map<string, { items?: Record<string, object>, fields?: Record<string, unknown> }>`.
  - `toDocs(data: object): StoreDocs` — ids: `core` (campos), `list-<kind>`, `tx-AAAA-MM`.
  - `fromDocs(docs: StoreDocs): object` — inverso; devolve o formato de `migrateData`.
  - `class SchemaError extends Error { details: {kind, key?, reason}[] }` — lançado quando um item não tem chave, repete chave ou (transações) tem `date` fora de `AAAA-MM-DD`.
  - `docSizeBytes(content: object): number` (tamanho JSON, para o relatório).

- [ ] **Step 1: testes que falham** (`schema.test.js`): ida e volta `fromDocs(toDocs(x))` igual a `migrateData(x)` para `sampleData()` e para `emptyData()`; valores saem em centavos inteiros em `toDocs` (ex.: `10.5` → `1050`) e voltam em reais; transações de meses diferentes vão para `tx-2026-11` e `tx-2026-12`; lista vazia gera documento vazio (não some); `SchemaError` para item sem `id`, `id` repetido e `date: "12/05/2026"`; valor `10.005` é registrado em `details` (motivo `"mais de 2 casas decimais"`) e lança `SchemaError`; `netWorthHistory` usa `month` como chave.
- [ ] **Step 2:** `npx vitest run src/lib/store/schema.test.js` → FALHA.
- [ ] **Step 3:** implementar. Registro dirigido por `KINDS` (nada de `if` por lista); `money` aceita caminho com ponto.
- [ ] **Step 4:** o mesmo comando → PASSA; depois `npm test`.
- [ ] **Step 5:** commit `feat: esquema de armazenamento por item com centavos`.

### Task 2: Diferença e gravação (`src/lib/store/diff.js`, `src/lib/store/cloudStore.js`)

**Files:**
- Create: `src/lib/store/diff.js`, `src/lib/store/cloudStore.js`, `src/lib/store/fakeFirestore.js` (Firestore falso em memória, só para testes)
- Test: `src/lib/store/diff.test.js`, `src/lib/store/cloudStore.test.js`

**Interfaces:**
- Consumes: `StoreDocs` (T1).
- Produces:
  - `diffDocs(prev: StoreDocs, next: StoreDocs): Op[]` com `Op = { docId: string, path: ["items", key] | ["fields", name], value?: unknown, remove?: true }` (um por item ou campo mudado).
  - `createCloudStore({ db, appId, deps? }): { readMarker(): Promise<object|null>, loadAll(): Promise<StoreDocs>, subscribe(handlers): () => void, commit(ops: Op[]): Promise<void> }`.
    - `readMarker`: lê `v2/meta` **do servidor** (`getDocFromServer`); erro de rede **propaga** (não vira `null`).
    - `loadAll`: `getDocs` da coleção `v2` no servidor.
    - `subscribe({ onChanges(changes: {docId, content, removed}[], info: {fromCache: boolean, hasPendingWrites: boolean}), onError })`: `onSnapshot` da coleção usando `docChanges()`.
    - `commit`: lotes de até 400 operações (`writeBatch`); cada op é `set` com `mergeFields` do **único** caminho (`FieldPath`) e `deleteField()` quando `remove`, criando o documento se não existir.

- [ ] **Step 1: testes que falham.** `diff.test.js`: sem mudança → `[]`; item editado → 1 op no caminho `items.<id>`; item removido → op `remove`; item novo em mês novo → op em `tx-<novo mês>`; campo de `core` mudado → 1 op. `cloudStore.test.js` com o Firestore falso: `commit` de 900 ops usa 3 lotes; duas pessoas editam itens **diferentes** do mesmo `tx-2026-12` e ambos ficam; mesmo item: vale o último; remover item não toca nos outros; `readMarker` com falha de rede rejeita; `subscribe` entrega mudanças com `hasPendingWrites` verdadeiro para escrita local.
- [ ] **Step 2:** rodar os dois arquivos → FALHA.
- [ ] **Step 3:** implementar (`deps` injetável como em `dailyBackup.js`). O Firestore falso implementa só o que o código usa: `doc`, `collection`, `setDoc` com `mergeFields`, `getDocs`, `getDocFromServer`, `onSnapshot` com `docChanges`, `writeBatch`, `FieldPath`, `deleteField`.
- [ ] **Step 4:** rodar → PASSA; `npm test`.
- [ ] **Step 5:** commit `feat: diferença por item e gravação em lotes no Firestore`.

### Task 3: Histórico de desfazer (`src/lib/undo.js`)

**Files:**
- Create: `src/lib/undo.js`
- Test: `src/lib/undo.test.js`

**Interfaces:**
- Produces: `diffItems(prev: object, next: object): { removed: {kind, key, item}[] }` (itens que existiam e sumiram, por lista de `KINDS`); `applyUndo(data: object, removed): object` (reinsere **só** esses itens, sem tocar no resto); `createUndoStack(limit = 10)`: `{ push(entry), pop(): entry | undefined, size }`.

- [ ] **Step 1: testes que falham:** `diffItems` acha 1 lançamento removido; `applyUndo` reinsere só ele e preserva uma edição feita depois em **outro** item; apagar **todos** os itens é desfeito por completo; pilha respeita o limite de 10.
- [ ] **Step 2–4:** FALHA → implementar → PASSA (`npm test`).
- [ ] **Step 5:** commit `feat: base do desfazer por itens removidos`.

### Task 4: Migração e simulação (`src/lib/store/migrate.js`)

**Files:**
- Create: `src/lib/store/migrate.js`
- Test: `src/lib/store/migrate.test.js`

**Interfaces:**
- Consumes: `toDocs`, `fromDocs`, `SchemaError` (T1); `createCloudStore` (T2); `saveSafetyCopy` (`src/lib/restore.js`).
- Produces:
  - `planMigration(legacyData: object): { docs: StoreDocs, report: Report }` — pura. `Report = { ok: boolean, counts: Record<string,number>, sumsCents: Record<string,number>, docCount: number, maxDocBytes: number, errors: {kind,key?,reason}[] }`. `ok` só é `true` quando `fromDocs(docs)` é igual (em centavos) aos dados originais e não há `errors`.
  - `runMigration({ db, appId, currentData, deps? }): Promise<Report>` — nesta ordem: recusa se o marcador `meta` já existe; usa `planMigration` e **para** se `!report.ok`; `saveSafetyCopy(reason: "migracao")`; grava os documentos com `commit`; **relê do servidor** (`loadAll`) e confere contagens e somas contra o plano; só então grava `v2/meta` com `{ version: 2, migratedAt, report }`. Falha em qualquer ponto → rejeita e **não** grava `meta`. Nunca escreve nem apaga em `finances/`.

- [ ] **Step 1: testes que falham:** dados de exemplo → `ok` com contagens e somas iguais às originais; dados com item sem `id` → `ok: false` e `runMigration` **não** escreve nada; segunda execução recusa; falha no meio da gravação → sem `meta`; releitura que difere do plano (documento adulterado no falso) → sem `meta`; execução repetida após falha reescreve de forma idempotente; nada é escrito em `finances/`.
- [ ] **Step 2–4:** FALHA → implementar → PASSA.
- [ ] **Step 5:** commit `feat: migração conferida para o novo formato`.

### Task 5: Simulação em Ajustes (sem gravar nada)

**Files:**
- Modify: `src/SettingsCenter.jsx`
- Test: `src/store-dry-run.test.jsx`

**Interfaces:**
- Consumes: `planMigration` (T4).
- Produces: card "Novo formato de armazenamento" em Ajustes com o botão **"Simular migração"**: roda `planMigration(data)` no navegador e mostra o relatório (nº de lançamentos, de cartões, soma dos lançamentos, nº de documentos que seriam criados, maior documento em KB, e erros em lista). **Não grava nada na nuvem.** O botão de migrar de verdade **não existe nesta etapa**.

- [ ] **Step 1: testes que falham:** clicar em "Simular migração" mostra "Tudo conferido" e as contagens para `sampleData()`; com um item sem `id` mostra o erro e não mostra "Tudo conferido"; `setDoc`/`commit` nunca são chamados.
- [ ] **Step 2–4:** FALHA → implementar → PASSA; `npm test` e `npm run build`.
- [ ] **Step 5:** commit `feat: simulação da migração em Ajustes`.

**Fim da Etapa A:** abrir PR (só quando o usuário pedir). Pode ser mesclado sem risco: nada muda no que o app grava. O usuário roda a simulação com os dados reais e só avança se estiver tudo conferido.

---

## Etapa B — troca do armazenamento (a parte delicada)

### Task 6: Hook do armazenamento novo (`src/lib/store/useCloudData.js`)

**Files:**
- Create: `src/lib/store/useCloudData.js`
- Test: `src/lib/store/useCloudData.test.jsx`

**Interfaces:**
- Consumes: `createCloudStore`, `diffDocs`, `toDocs`, `fromDocs` (T1–T2).
- Produces: `useCloudData({ user, db, appId }): { data, setData, status: "loading"|"ready"|"error"|"denied", retry() }`.
  - `setData` aceita valor ou função (igual ao `useState`); a cada mudança, grava depois de 400 ms **só o `diffDocs`** entre o último estado gravado e o novo.
  - Mudanças remotas entram por `onChanges` e são aplicadas **por documento** sobre o estado atual; snapshots com `hasPendingWrites` (eco local) são ignorados.
  - Trocar de usuário ou sair zera o estado e cancela gravações pendentes.
  - Sem rede e sem cache: `status: "error"`, **nada gravado**.

- [ ] **Step 1: testes que falham (Firestore falso):** editar um lançamento grava **1 op**; duas edições seguidas em 1 s viram um lote e **nenhuma é sobrescrita pelo eco**; mudança remota em outro item aparece sem perder a edição local não gravada; trocar de conta descarta gravação pendente; erro de rede → `error` e zero gravações; `permission-denied` → `denied`.
- [ ] **Step 2–4:** FALHA → implementar → PASSA.
- [ ] **Step 5:** commit `feat: hook de dados com gravação item a item`.

### Task 7: `App` escolhe o armazenamento pelo marcador

**Files:**
- Modify: `src/App.jsx`
- Create: `src/lib/store/useLegacyData.js` (o `hydrate`/salvamento atuais movidos para um hook com o mesmo retorno `{ data, setData, status, retry }`, **sem mudar o comportamento**)
- Test: `src/App.test.jsx` (já existe; ampliar)

**Interfaces:**
- Consumes: `useCloudData` (T6), `createCloudStore().readMarker` (T2).
- Produces: `App` lê o marcador `v2/meta` do servidor depois do login; se existe → `useCloudData`; se não existe → `useLegacyData` (comportamento de hoje). Erro de rede ao ler o marcador → tela "Não foi possível carregar" (nunca cai no formato antigo por engano). O "protetor de estado vazio" (`hasMeaningfulUserData` na gravação) e o backup local `LOCAL_PREVIOUS_BACKUP_KEY` valem **só** no caminho antigo.

- [ ] **Step 1: testes que falham:** sem `meta` → usa o caminho antigo (mesmas gravações dos testes atuais); com `meta` → usa o novo e **não** grava em `finances/`; marcador com erro de rede → tela de erro e zero gravações; todos os testes atuais de `App.test.jsx` continuam passando.
- [ ] **Step 2–4:** FALHA → implementar → PASSA; `npm test`, `npm run build`.
- [ ] **Step 5:** commit `feat: app usa o novo armazenamento quando migrado`.

### Task 8: Desfazer no lugar da trava

**Files:**
- Modify: `src/App.jsx`, `src/components/` (toast com ação)
- Test: `src/undo-ui.test.jsx`

**Interfaces:**
- Consumes: `diffItems`, `applyUndo`, `createUndoStack` (T3); `data`/`setData` (T6).
- Produces: depois de apagar itens (lançamento, compra, meta, investimento, cartão), aparece "Item apagado — **Desfazer**" por 8 s; **Desfazer** reinsere só o apagado. No armazenamento novo **não existe** "Alteração bloqueada"; apagar o último item é permitido.

- [ ] **Step 1: testes que falham:** apagar o **único** lançamento funciona e mostra "Desfazer"; clicar em Desfazer o traz de volta; uma edição de outro item feita depois **permanece**; no caminho antigo a trava continua como hoje.
- [ ] **Step 2–4:** FALHA → implementar → PASSA.
- [ ] **Step 5:** commit `feat: Desfazer ao apagar itens`.

### Task 9: Cache local persistente

**Files:**
- Modify: `src/lib/firebase.js`
- Test: `src/lib/firebase.test.js`

**Interfaces:**
- Produces: `db` criado com `initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })`; se a API falhar (navegador sem IndexedDB), cai para `getFirestore(app)` sem derrubar o app.

- [ ] **Step 1: teste que falha:** com `initializeFirestore` simulado lançando erro, `db` ainda é criado pelo caminho simples e o módulo não lança.
- [ ] **Step 2–4:** FALHA → implementar → PASSA; `npm run build`.
- [ ] **Step 5:** commit `feat: cache local persistente do Firestore`.

### Task 10: Botão de migrar, volta ao formato antigo e roteiro

**Files:**
- Modify: `src/SettingsCenter.jsx`
- Create: `docs/migracao/passo-a-passo.md`, `src/lib/store/rollback.js`
- Test: `src/store-migrate-ui.test.jsx`, `src/lib/store/rollback.test.js`

**Interfaces:**
- Consumes: `runMigration` (T4).
- Produces:
  - Em Ajustes, **"Migrar agora"** só fica ativo depois de uma simulação sem erros; pede confirmação (texto avisa que os dois aparelhos devem recarregar e que o backup JSON deve estar exportado) e mostra o relatório final.
  - `rollbackToLegacy({ db, appId, currentData, deps? }): Promise<void>` — grava o estado atual em `finances/shared_state` (cópia de segurança antes, `reason: "volta"`) e **só depois** remove `v2/meta`. Botão **"Voltar ao formato antigo"** em Ajustes, com confirmação.
  - `docs/migracao/passo-a-passo.md` (sem dados reais): 1) exportar JSON; 2) simular; 3) migrar; 4) recarregar nos dois aparelhos e conferir saldo e contagens; 5) como voltar atrás.

- [ ] **Step 1: testes que falham:** "Migrar agora" desativado antes da simulação e com erros; confirmação cancelada não grava nada; sucesso mostra o relatório; `rollbackToLegacy` grava a cópia de segurança **antes** e remove o marcador **por último**; falha na cópia → marcador permanece.
- [ ] **Step 2–4:** FALHA → implementar → PASSA.
- [ ] **Step 5:** commit `feat: migrar e voltar ao formato antigo em Ajustes`.

**Fim da Etapa B:** o PR só deve ser mesclado depois de a Etapa A estar no ar e a simulação ter conferido com os dados reais.

---

## Etapa C — fechar (plano próprio, depois de semanas estável)

Backups diários em partes (para não bater no 1 MB do próprio backup), remoção do caminho antigo, upgrade do Firebase e `npm audit`, e troca dos e-mails das regras por UIDs. Cada um vira um plano curto quando for a hora.

## Autorrevisão

- **Cobertura do spec:** itens 3 (documentos por item: T1–T2), 4 (cache: T9), 6 (sem eco e Desfazer: T6, T8), 14 (centavos: T1) e "Proteção dos dados reais" (backup JSON, simulação, migração com comparação e documento antigo preservado: T4, T5, T10). Item 18 (Firebase) fica na Etapa C.
- **Tipos consistentes:** `StoreDocs`, `Op`, `Report` e o retorno dos hooks são definidos uma vez e reusados.
- **Proporção:** só assinaturas, testes e decisões; sem corpo de função.
