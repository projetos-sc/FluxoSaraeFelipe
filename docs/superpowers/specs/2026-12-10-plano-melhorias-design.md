# Plano de melhorias — Fluxo do Casal

Data: 2026-12-10
Origem: auditoria completa do código (App.jsx, SettingsCenter.jsx, dataConfig.js, deploy).
Status: plano aprovado em conversa para registro. **Nenhuma fase foi implementada ainda.**

## Intenção

Tornar o app confiável para guardar o dinheiro do casal: sem risco de perda de dados, sem
números errados e sem acesso de terceiros. O app continua com a mesma aparência e telas;
muda o que está por baixo.

## Objetivos

- Login com Google restrito aos 2 e-mails do casal; remover o PIN depois.
- Sair do limite de 1 MB do Firestore, de graça.
- Fim da perda de dados por edição simultânea e pelo "eco" do salvamento.
- Backup real, com histórico, e confirmação antes de qualquer restauração.
- Corrigir os erros de cálculo e de data apontados na auditoria.

## Não-objetivos

- Reescrever o app do zero ou mudar o visual.
- Usar serviços pagos (plano Blaze, Cloud Functions, exportação gerenciada).
- Guardar backups ou dados financeiros no repositório (ele é **público**).

## Restrições

- Deploy automático a cada push na `main` (GitHub Pages): trabalhar só em branches e PRs.
- Plano gratuito do Firebase (Spark). Conferir as cotas atuais no console antes da fase 3.
- O acesso ao console do Firebase é do casal: regras, provedor Google e domínios
  autorizados são aplicados por eles, com texto e passo a passo entregues por nós.

## Decisões de abordagem

| Tema | Escolhido | Alternativa descartada |
|---|---|---|
| Limite de 1 MB | Um documento por item (lançamento, compra, investimento...) + cache local do Firestore | Manter documento único e arquivar anos antigos: não resolve conflitos de edição |
| Backup | Cópia diária feita pelo app (mantém 30) + aviso semanal para baixar JSON + cópia automática antes de restaurar/importar | Funções agendadas e exportação gerenciada exigem plano pago |
| Último lançamento | Excluir é comando explícito, com botão "Desfazer" | Trava "ficou tudo vazio" (impede apagar o último e ressuscita dados) |
| Centavos | Cálculos em centavos desde a fase 2; armazenamento em centavos na migração da fase 3 | Migrar o armazenamento duas vezes |
| Excluir cartão | Padrão "arquivar"; excluir de vez remove as compras, igual nos dois caminhos | Manter dois comportamentos |

## Fase 1 — Base segura (não mexe nos dados)

Lógica pura vai para `src/lib/` com testes automáticos.

| # | Item |
|---|---|
| 8 | Datas e mês no horário de Brasília (hoje usa UTC e erra depois das 21h) |
| 16 | Card de investimentos clicável (`Card` repassa `onClick`/`title`) |
| 17 | Tailwind instalado (sem CDN), com plugin de animação e classes faltantes |
| 18 | `package-lock.json` e deploy com `npm ci` |
| 19 | Verificação automática (build + testes) em todo PR |
| 20, 21 | Remover `fluxo_do_casal_oficial_nuvem (2).tsx` e código morto; criar `.gitignore`; dividir `App.jsx` por telas |
| 22 | `prompt()` vira janela do app; confirmar exclusão de meta; `aria-label` nos botões de ícone; renomear perfil só ao sair do campo |

Pronto quando: build e testes passam no CI; nenhum dado é tocado.

## Fase 2 — Regras de negócio (armazenamento atual)

| # | Item |
|---|---|
| 9 | Compra de cartão com **data da compra**; dia de fechamento passa a valer; editar não muda a data |
| 10 | "Fatura paga" com uma única fonte de verdade (Lançamentos e Cartões mostram o mesmo) |
| 11 | Cartão: arquivar por padrão; excluir de vez remove as compras; mesmo comportamento em Cartões e Ajustes |
| 12 | Histórico de patrimônio guarda valor por perfil; casal = soma |
| 13 | Mês de corte das faturas vira configuração (padrão `2026-11`) |
| 14 | Somas em centavos inteiros; valores negativos barrados nos formulários |
| 15 | Painel "Bancos e Contas" renomeado para "Movimento do mês por conta" |
| 22 | Fatura usa o mês de vencimento correto quando o vencimento cai depois do fechamento |

Pronto quando: testes cobrem faturas, parcelas, datas e somas; totais conferem com os atuais.

## Fase 3 — Nuvem (a mais delicada)

| # | Item |
|---|---|
| 1, 2 | Login Google; regras do Firestore liberam só os 2 e-mails; remover o PIN |
| 3, 4, 6 | Um documento por item; cache local; sem substituição do estado inteiro (acaba o eco); "Desfazer" no lugar da trava |
| 5, 7 | Backup diário (últimos 30); aviso semanal; cópia de segurança e confirmação antes de restaurar/importar |
| 14 | Valores gravados em centavos |
| 18 | Firebase atualizado (vulnerabilidades do `npm audit`) |

Proteção dos dados reais:
1. Backup JSON exportado antes de começar.
2. Testes num projeto Firebase separado, com cópia dos dados.
3. Migração com comparação antes/depois (saldo, nº de lançamentos, valor de cada fatura).
4. Documento antigo **não é apagado** (permite voltar atrás).

## Pendências do casal

- Aprovar a ordem das fases.
- Antes da fase 3: os 2 e-mails do Google; colar as regras no console; ligar o provedor Google; adicionar o domínio do GitHub Pages.
- Informar o que está hoje nas regras do Firestore (se estiverem abertas, a fase 3 sobe de prioridade).
- Confirmar se antes de 2026-11 os cartões eram lançados à mão (define o mês de corte).

## A critério de quem implementar

Estrutura exata das pastas de `src/`, biblioteca de testes (sugestão: Vitest), versão do Firebase
na atualização e detalhes visuais das janelas novas.

## Divisão da fase 3

A fase 3 foi dividida: **3A** acesso seguro (login Google, regras só para as duas contas, remoção do PIN), **3B** armazenamento por item com centavos e histórico, **3C** backups diários e Firebase atualizado.
