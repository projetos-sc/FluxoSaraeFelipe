# Dependências e `npm audit`

Estado em dezembro de 2026, Firebase 10.14.1.

## Resultado do `npm audit`
- **Produção** (`npm audit --omit=dev`): 11 achados (6 moderados, 5 altos). Todos descendem de `firebase`
  (pacotes `@firebase/auth`, `functions`, `storage` e seus `-compat`), que dependem de `undici` e `@grpc/grpc-js`.
- **Tudo** (com dependências de desenvolvimento): 17 achados (9 moderados, 6 altos, 2 críticos). Os extras estão em
  ferramentas de teste e build (`vitest`, `tinypool`, `esbuild`); só rodam na máquina de quem desenvolve ou no CI.

## Por que isso não atinge o app publicado
`undici` e `@grpc/grpc-js` são bibliotecas de rede para **Node**. O navegador usa o próprio `fetch` e WebChannel.
Conferido no bundle gerado (`dist/assets/*.js`): **0 ocorrências** de `undici` e de `@grpc`. As ferramentas de teste
também não vão para o site.

## Por que ainda não foi feito o upgrade do Firebase
`npm audit fix --force` pularia para uma versão maior do Firebase. O app depende de comportamentos que só existem
no Firestore real (cache local persistente, ordem dos snapshots, regras de acesso), e os testes automáticos usam um
Firestore falso. Um upgrade sem um teste contra o servidor real troca um risco que não afeta o app por um risco
real de regressão com os dados do casal.

## Quando fazer
Quando houver um projeto Firebase de teste (grátis), fazer o upgrade lá primeiro: abrir, editar, migrar, voltar,
restaurar uma cópia, e só então publicar. Até lá, repetir `npm audit --omit=dev` de vez em quando e conferir o bundle
com `grep -c "undici\|@grpc" dist/assets/*.js`.

## Atualização para o Firebase 13.5.0

- `npm audit --omit=dev` passou de 11 achados (6 moderados, 5 altos) para **0**: a correção veio no `@grpc/grpc-js`/`undici` que o Firebase 13 traz.
- O Firebase 13 pede **Node 24.12 ou mais** para instalar e compilar (os pacotes `@firebase/*` declaram isso). O app publicado roda no navegador e não depende do Node. Por isso o CI e o deploy passaram para Node 24 e o `package.json` declara `engines`.
- Os achados que sobram no `npm audit` completo estão só nas ferramentas de desenvolvimento (Vitest e dependências). Não vão para o site publicado.
- Verificado: 399 testes, build, 11 testes no emulador do Firestore (inclui as regras reais) e a tela de login no Chromium sem erros no console.
- **Não verificado:** o login com Google e a sincronização reais com a nuvem do casal. Isso só se confere depois da publicação, abrindo o app.

