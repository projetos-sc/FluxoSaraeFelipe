# Fase 3C: cópias em partes e aviso de falha — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (execução direta na sessão). Steps usam checkbox.

**Goal:** As cópias de segurança (diária, "antes-…", volta ao formato antigo) deixam de depender do limite de 1 MB de um documento, e o usuário é avisado quando a cópia diária falha.

**Architecture:** Uma cópia pequena continua sendo um documento só (`data`), como hoje. Acima de `MAX_INLINE_CHARS` ela vira um documento principal `{chunked:true, parts:N, counts}` mais N documentos `<id>__p<i>` com pedaços do JSON em texto. As partes são gravadas ANTES do principal; apagar remove o principal por último não, remove as partes primeiro e o principal depois. Quem lê reconstrói o JSON e confere o número de partes.

**Tech Stack:** React 18, Firebase 10.14 (Firestore), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-plano-melhorias-design.md` (fase 3) e o relatório da revisão da Etapa B (I7: cópias param de funcionar acima de ~1 MB).

## Global Constraints
- Repositório PÚBLICO: nada de e-mails reais, dados financeiros ou backups em arquivos, testes ou commits (e-mails de teste: `@exemplo.test`).
- Formato antigo das cópias (campo `data`) continua legível: cópias já gravadas não podem quebrar.
- Ids de cópia diária são `AAAA-MM-DD`; ids com `__p<i>` nunca casam com essa regra, então a listagem e a limpeza dos 30 dias não os tratam como cópias.
- Sem rede/erro ao gravar uma parte: nada de documento principal apontando para partes que faltam.
- Nenhum teste contra o Firestore real; só Firestore falso.

## Review Focus
- Dados com acentos e emojis (UTF-8 de 2 a 4 bytes) não podem estourar 1 MiB por parte.
- Falha no meio da gravação das partes não deixa cópia "meio feita" visível como válida.
- Cópia antiga (sem `chunked`) continua restaurando.
- Limpeza dos 30 dias apaga as partes das cópias removidas, e só delas.
- Parte faltando ou texto corrompido na leitura: erro claro, nunca restaurar dado parcial.

---

### Task 1: Cópias em partes

**Files:**
- Create: `src/lib/backupDocs.js`, `src/lib/backupDocs.test.js`
- Modify: `src/lib/dailyBackup.js`, `src/lib/restore.js`, `src/SettingsCenter.jsx` (restoreDaily), testes existentes afetados

**Interfaces:**
- Produces: `MAX_INLINE_CHARS = 200000`, `CHUNK_CHARS = 200000`,
  `writeBackupDoc({ db, appId, id, fields, data, deps }): Promise<void>` (grava partes, depois o principal; `fields` são os metadados),
  `readBackupData({ db, appId, id, main, deps }): Promise<object>` (aceita o principal já lido),
  `deleteBackupDoc({ db, appId, id, main, deps }): Promise<void>`,
  `backupCounts(data): { transactions, cards }`.
- Consumes: `clonePersistedData` de `localBackup.js`.

- [ ] **Step 1:** Testes (RED) em `backupDocs.test.js` com Firestore falso em memória: pequeno fica inline; grande vira partes (cada parte ≤ `CHUNK_CHARS` caracteres) e relê igual (incluindo acentos e emoji); falha ao gravar a parte 2 não grava o principal; parte faltando na leitura rejeita; `deleteBackupDoc` apaga partes e principal; cópia antiga (`data` direto) lê.
- [ ] **Step 2:** Implementar `backupDocs.js`.
- [ ] **Step 3:** Testes (RED) de integração: `runDailyBackup` com dados grandes grava em partes e a limpeza dos 30 dias remove também as partes; `saveSafetyCopy` com dados grandes; `listDailyBackups` devolve `load()` que reconstrói; restaurar pela tela com cópia em partes.
- [ ] **Step 4:** Ligar `dailyBackup.js`, `restore.js` (`saveSafetyCopy`, `listDailyBackups` com `load()`), `SettingsCenter.restoreDaily` (usa `await b.load()`).
- [ ] **Step 5:** `npm test` e `npm run build`; commit.

### Task 2: Aviso quando a cópia diária falha

**Files:** Modify `src/App.jsx`; Test `src/App.test.jsx`.

- [ ] **Step 1:** Teste (RED): quando a cópia diária falha, aparece o aviso "Não foi possível guardar a cópia diária" uma vez por abertura, e o app continua normal.
- [ ] **Step 2:** No efeito da cópia diária, `catch` mostra o aviso (uma vez por sessão, via ref).
- [ ] **Step 3:** `npm test`; commit.

### Task 3: Documentação de segurança das dependências

**Files:** Create `docs/seguranca/dependencias.md`.

- [ ] **Step 1:** Registrar o resultado do `npm audit` (11 em produção, 17 no total), por que os pacotes citados (`undici`, `@grpc/grpc-js`) não estão no bundle publicado (verificado), e por que o upgrade maior do Firebase fica para quando houver um teste contra o Firestore real. Sem dados pessoais.
- [ ] **Step 2:** commit.
