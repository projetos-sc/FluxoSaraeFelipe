# Passo a passo: trancar os dados do Fluxo do Casal

Hoje as regras do Firestore só exigem "estar logado", e o login anônimo está ligado: qualquer pessoa que abra o site entra como usuário anônimo e lê os dados.
Este roteiro troca isso por login com Google, liberado só para as duas contas do casal.

**Importante:** o repositório é público. Os e-mails reais só entram no **console do Firebase**, nunca em arquivos do repositório.

## Ordem (não pule etapas)

1. **Faça um backup.** Abra o app atual, vá em Ajustes e exporte o backup em JSON. Guarde o arquivo num lugar seu (não no repositório).
2. **Ligue o login Google.** Console do Firebase → Authentication → Sign-in method → Google → Ativar → Salvar.
3. **Autorize o site.** Authentication → Settings → Authorized domains → Adicionar domínio: `projetos-sc.github.io`. Confirme o endereço real em GitHub → Settings → Pages.
4. **Publique o app novo.** Mescle o pull request e espere o deploy do GitHub Pages terminar.
5. **Teste nos dois celulares.** Abra o site, toque em "Entrar com Google" e entre com a conta de cada um. Se a janela não abrir, anote o erro e avise.
6. **Troque as regras.** Firestore Database → Rules. Cole o texto de `firestore.rules`, troque `__EMAIL_FELIPE__` e `__EMAIL_SARA__` pelos e-mails reais (mantenha as aspas) e clique em **Publish**.
7. **Desligue o login anônimo.** Authentication → Sign-in method → Anonymous → Desativar.
8. **Confira.**
   - Rode `node scripts/verify-locked.mjs` (ele entra como anônimo e tenta ler, sem mostrar dados): deve imprimir `TRAVADO`.
   - Abra o site numa janela anônima e entre com **outra** conta Google: deve aparecer "Esta conta não tem acesso a este painel."

## Como voltar atrás

Se algo der errado depois do passo 6:

1. Firestore → Rules → histórico de versões → restaure a versão anterior (as regras antigas, abertas).
2. Authentication → Sign-in method → reative **Anonymous**.
3. Os dados não foram alterados por este roteiro. Se precisar, importe o backup JSON do passo 1 em Ajustes.
