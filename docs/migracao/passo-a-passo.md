# Migração para o novo formato de armazenamento

Roteiro para migrar os dados do formato antigo (um único documento) para o novo
(um documento por bloco). Nada aqui contém dados reais.

## Antes de começar
1. Exporte o backup JSON em **Ajustes → Backup de Dados** e guarde **fora do GitHub**.
2. Abra o app em **um aparelho só**. Feche o app no outro.
3. **Passo manual no console do Firebase** (ainda não testado no servidor real):
   Firestore → Índices → *Single field* → adicione uma isenção na coleção `v2`
   para os campos `items` e `fields` (desligar a indexação deles). Isso evita o
   limite de 40.000 entradas de índice por documento.

## Migrar
1. Em **Ajustes → Novo formato de armazenamento**, clique em **Simular migração**.
2. Só continue se aparecer **"Tudo conferido"**. Se houver problemas, pare e avise.
3. Clique em **Migrar agora** e confirme. O app confere os números relendo do
   servidor e só então grava o marcador final.
4. Clique em **Recarregar agora**.
5. **Nos dois aparelhos:** reabra o app e compare saldo, número de lançamentos e
   valor das faturas com o que você via antes.

## Se algo parecer errado
- Em **Ajustes → Novo formato de armazenamento** use **Voltar ao formato antigo**.
  Antes de voltar, o app guarda uma cópia de segurança. O documento antigo nunca é
  apagado pela migração.
- Recarregue o app nos dois aparelhos depois de voltar.
- Em último caso, restaure o backup JSON exportado no passo 1.

## Observações
- Depois de migrar, cartões, metas, investimentos e compras no cartão aparecem
  ordenados por identificador, e os lançamentos por data.
- Sem rede, o app mostra um erro de carregamento e **não** grava nada.
- Apagar um item mostra "Desfazer" por alguns segundos.
