# Regras do Firestore

Acesso liberado só para as duas contas Google que aparecem em `firestore.rules`, identificadas pelo
**UID** do Firebase Authentication (e não pelo e-mail, porque este repositório é público).

1. Firebase Console → Authentication → Sign-in method: ativar **Google**.
2. Authentication → Settings → Authorized domains: incluir o domínio onde o app roda.
3. Publicar as regras: colar o conteúdo de `firestore.rules` em Firestore → Regras → **Publicar**
   (ou `firebase deploy --only firestore:rules`).

Depois de publicar, o acesso anônimo deixa de funcionar.

## Trocar ou incluir uma conta

O UID está em Authentication → Users → coluna "UID de usuário" (a pessoa precisa ter entrado uma vez
com o Google). Troque o UID na lista de `firestore.rules`, publique e confira que a conta entra.
Nunca coloque e-mails nesta lista: um teste (`src/sem-emails.test.js`) falha se aparecer algum no repositório.

## Voltar atrás

O console guarda o histórico de regras publicadas (Firestore → Regras → Histórico). Se alguém ficar
sem acesso depois de publicar, reponha a versão anterior ali.
