# Pagamento parcial da fatura do cartão (desenho)

## Intenção
Felipe paga a fatura em duas vezes (por volta do dia 10 e do dia 20, o vencimento do cartão dele). Hoje a fatura só tem
"paga" ou "pendente", então não dá para registrar "paguei 400, faltam 600". O pedido: pagar uma parte e depois o resto,
**com a data de cada pagamento**.

## Objetivos
- Registrar pagamentos de uma fatura, cada um com valor e data (padrão: hoje; qualquer dia vale).
- A fatura mostra "Pago X · Falta Y". A parte paga entra no saldo **na data em que foi paga**; o resto fica pendente no vencimento.
- Se uma compra mudar depois, o resto se ajusta sozinho (resto = total da fatura menos o que já foi pago).
- Faturas já marcadas como pagas continuam pagas, no vencimento, sem mudar nenhum saldo.

## Fora do escopo
- Juros e rotativo, parcelamento da fatura pelo banco, pagamentos agendados ou "dividir antes" (fica para depois, se ele quiser).
- Mudar como a fatura inteira funciona quando não há pagamentos parciais.

## Anti-objetivos
- Mexer em qualquer saldo ou fatura já existente. Perder ou duplicar dados na migração para o formato novo da nuvem.

## Abordagens consideradas
1. **Só registrar o que foi pago (escolhida pelo Felipe).** Botão "Pagar parte" com valor e data.
2. Dividir antes, com partes futuras pendentes. Prevê melhor o caixa, mas exige planejar. Fica de fora por ora.
3. Os dois juntos. Mais completo, mudança maior. Descartado por ora; o dado escolhido deixa a porta aberta.

## Decisões do desenho
- **Dado novo:** lista `statementPayments`, itens `{ id, cardId, month, date, amount }` (valor em reais no app; centavos na nuvem,
  como as outras listas). Entra no formato novo como mais um tipo de lista (`list-statementPayments`), então a migração,
  as cópias e o backup externo o levam sem código extra. `paidStatements` (verdadeiro/falso) continua existindo.
- **Regra da fatura:** se `paidStatements[cartão-mês]` é verdadeiro, vale como hoje (paga no vencimento). Senão, cada
  pagamento vira uma linha **paga** na data dele, e o resto (total − soma) vira a linha **pendente** no vencimento.
  Resto zero ou negativo: some a linha pendente (fatura quitada).
- **Cartões:** cada fatura lista os pagamentos (valor, data, editar e apagar) e tem "Pagar parte" e "Pagar o resto".
  A janelinha pede valor (padrão: o que falta) e data (padrão: hoje).
- **Lançamentos:** as linhas de pagamento são derivadas e o selo delas não alterna (edita-se em Cartões). Na linha pendente
  da fatura, sem pagamentos, o selo funciona como hoje. Com pagamentos, abre a janelinha de "Pagar o resto".
- **Apagar cartão** apaga também os pagamentos dele.

## Chamadas minhas (para você conferir)
- Pagamento **maior que o que falta é recusado**, com aviso. Se uma compra for apagada depois e a soma passar do total,
  a fatura mostra "Pago a mais R$ X" e não gera linha pendente.
- Faturas marcadas como pagas antes desta mudança ficam como estão (pagas no vencimento), em vez de virarem pagamentos com data.
- Desmarcar uma fatura inteira como paga continua funcionando; ela volta a aceitar pagamentos parciais.

## O que fica para quem constrói
Nomes dos componentes e textos exatos, validação dos campos, testes (incluindo a migração para o formato novo no emulador).
