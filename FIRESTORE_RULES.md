# Regras do Firestore

Acesso liberado só para as duas contas Google em `firestore.rules`.

1. Firebase Console → Authentication → Sign-in method: ativar **Google**.
2. Authentication → Settings → Authorized domains: incluir o domínio onde o app roda.
3. Publicar as regras: `firebase deploy --only firestore:rules` (ou colar o conteúdo em Firestore → Rules).

Depois de publicar, o acesso anônimo deixa de funcionar.
