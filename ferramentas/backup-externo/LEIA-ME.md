# Backup externo (repositório privado)

Uma vez por semana, uma rotina do GitHub lê os dados do Firestore **só para leitura** e guarda dois arquivos num
**repositório privado**, fora do projeto Firebase:

- `backup-AAAA-MM-DD.json`: no mesmo formato do botão "Exportar Backup". Para restaurar, use "Restaurar Arquivo" em Ajustes.
- `bruto-AAAA-MM-DD.json`: os documentos do Firestore como estão, para o caso de o formato do app mudar.

O histórico do Git guarda todas as semanas. Se os dados estiverem vazios, a rotina **falha** (e o GitHub avisa por e-mail)
em vez de guardar um arquivo vazio.

## O que fica onde

| Coisa | Onde |
|---|---|
| Código da ferramenta | Este repositório (público), pasta `ferramentas/backup-externo` |
| Arquivo da rotina | Repositório **privado**, em `.github/workflows/backup.yml` (modelo: `workflow-repositorio-privado.yml`) |
| Chave da conta de serviço | Segredo `FIREBASE_SERVICE_ACCOUNT` do repositório **privado**. Nunca em arquivo, nunca neste repositório |
| Backups gerados | Repositório **privado**, pasta `backups/` |

## Passo a passo

1. **Criar o repositório privado** (por exemplo, `fluxo-backups`) na organização `projetos-sc`, com a opção *Private*.
2. **Criar a conta de serviço só de leitura** (Google Cloud, projeto `fluxo-de-caixa-59dd1`):
   IAM e administrador > Contas de serviço > Criar. Nome: `backup-leitura`. Papel: **Leitor do Cloud Datastore**
   (`roles/datastore.viewer`) e **nenhum outro**. Esse papel lê o Firestore e não escreve nem apaga nada.
3. **Criar a chave** dessa conta (aba Chaves > Adicionar chave > JSON). Abra o arquivo baixado, copie **todo** o conteúdo e
   cole no segredo do repositório privado: Settings > Secrets and variables > Actions > New repository secret, nome
   `FIREBASE_SERVICE_ACCOUNT`. Depois **apague o arquivo baixado** do computador. Não cole a chave em conversas.
4. **Criar o arquivo da rotina** no repositório privado (`.github/workflows/backup.yml`) com o conteúdo de
   `workflow-repositorio-privado.yml`, trocando `COLE_AQUI_O_COMMIT` pelo commit da ferramenta que você aprovou.
5. **Rodar uma vez à mão:** aba Actions > "Backup semanal do Fluxo do Casal" > Run workflow. Confira que apareceu a pasta
   `backups/` com os dois arquivos e que o log mostra só contagens.

## Cuidados

- O repositório de backups **precisa ser privado**: os arquivos têm todo o seu dinheiro.
- A rotina executa código do repositório público, **fixo num commit**. Para atualizar a ferramenta, troque o número do
  commit no arquivo da rotina depois de olhar a mudança.
- Se a chave vazar, apague-a em Contas de serviço > Chaves, crie outra e troque o segredo.
- Esse backup protege contra apagar o projeto Firebase por engano e contra erro nos dados. Ele **não** é criptografado:
  quem entrar no repositório privado lê tudo. Mantenha poucas pessoas com acesso.
- **Atualizar a ferramenta:** depois de mesclar uma correção no repositório público, troque o número do commit em
  `.github/workflows/backup.yml` do repositório privado pelo commit novo da `main` e rode a rotina uma vez à mão.
