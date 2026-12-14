import { describe, it, expect } from "vitest";
import {
  statementMonthForPurchase, statementDueDate, purchaseInstallments,
  installmentsForCardMonth, cardStatementStartMonth, defaultPurchaseDate,
  buildCardStatements, withCardStatements, toggleStatementPaid, setCardActive, deleteCardWithPurchases,
  statementPaymentsFor, statementSummary, validateStatementPayment,
} from "./cards";

describe("statementMonthForPurchase", () => {
  it("compra no dia do fechamento fica na fatura do mês", () => expect(statementMonthForPurchase("2026-11-10", 10)).toBe("2026-11"));
  it("compra no dia seguinte vai para a fatura seguinte", () => expect(statementMonthForPurchase("2026-11-11", 10)).toBe("2026-12"));
  it("virada de ano", () => expect(statementMonthForPurchase("2026-12-20", 10)).toBe("2027-01"));
  it("fechamento 31 em mês curto mantém o mês", () => expect(statementMonthForPurchase("2026-12-28", 31)).toBe("2026-12"));
  it("fechamento 1 e compra no dia 1 fica no mês", () => expect(statementMonthForPurchase("2026-11-01", 1)).toBe("2026-11"));
  it("data inválida dá null", () => { expect(statementMonthForPurchase("lixo", 10)).toBeNull(); expect(statementMonthForPurchase("", 10)).toBeNull(); });
});

describe("statementDueDate", () => {
  it("vencimento depois do fechamento fica no mesmo mês", () => expect(statementDueDate("2026-11", 10, 15)).toBe("2026-11-15"));
  it("vencimento antes do fechamento vai para o mês seguinte", () => expect(statementDueDate("2027-01", 25, 5)).toBe("2027-02-05"));
  it("virada de ano no vencimento", () => expect(statementDueDate("2027-12", 25, 5)).toBe("2028-01-05"));
  it("vencimento 31 vira o último dia do mês", () => {
    expect(statementDueDate("2027-01", 5, 31)).toBe("2027-01-31");
    expect(statementDueDate("2027-02", 5, 31)).toBe("2027-02-28");
  });
  it("antes de janeiro/2027 o vencimento fica no mesmo mês, mesmo com vencimento antes do fechamento", () => {
    expect(statementDueDate("2026-12", 25, 5)).toBe("2026-12-05");
    expect(statementDueDate("2026-11", 10, 10)).toBe("2026-11-10");
  });
  it("fechamento igual ao vencimento vence no mês seguinte", () => expect(statementDueDate("2027-01", 10, 10)).toBe("2027-02-10"));
  it("vencimento ausente vale 10", () => expect(statementDueDate("2026-11", 1, undefined)).toBe("2026-11-10"));
});

describe("purchaseInstallments", () => {
  const card = { id: "c1", closingDay: 10, dueDay: 15 };
  it("R$ 100 em 3x comprado em 05/12 com fechamento 10", () => {
    const rows = purchaseInstallments({ purchaseDate: "2026-12-05", totalAmount: 100, installments: 3 }, card);
    expect(rows.map((r) => r.month)).toEqual(["2026-12", "2027-01", "2027-02"]);
    expect(rows.map((r) => r.amountCents)).toEqual([3333, 3333, 3334]);
    expect(rows.map((r) => r.index)).toEqual([0, 1, 2]);
  });
  it("compra depois do fechamento começa na fatura seguinte", () => {
    const rows = purchaseInstallments({ purchaseDate: "2026-12-20", totalAmount: 50, installments: 1 }, card);
    expect(rows).toEqual([{ index: 0, month: "2027-01", amountCents: 5000 }]);
  });
  it("data inválida ou total zero não gera parcelas", () => {
    expect(purchaseInstallments({ purchaseDate: "lixo", totalAmount: 10, installments: 1 }, card)).toEqual([]);
    expect(purchaseInstallments({ purchaseDate: "2026-12-05", totalAmount: 0, installments: 1 }, card)).toEqual([]);
  });
});

describe("installmentsForCardMonth", () => {
  const card = { id: "c1", closingDay: 10, dueDay: 15 };
  const purchases = [{ id: "p1", cardId: "c1", description: "TV", totalAmount: 100, installments: 3, purchaseDate: "2026-12-05" }];
  it.each([["2026-12", 33.33, 1], ["2027-01", 33.33, 2], ["2027-02", 33.34, 3]])("em %s a parcela é %d (nº %d)", (month, amount, number) => {
    const rows = installmentsForCardMonth(purchases, card, month);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: `p1-${number - 1}`, description: "TV", amount, number, of: 3 });
    expect(rows[0].purchase).toBe(purchases[0]);
  });
  it("mês fora do parcelamento não tem linhas", () => expect(installmentsForCardMonth(purchases, card, "2027-03")).toEqual([]));
  it("compra de outro cartão não entra", () => expect(installmentsForCardMonth(purchases, { id: "c2", closingDay: 10 }, "2026-12")).toEqual([]));
  it("respeita o fechamento: compra em 20/12 só aparece em janeiro", () => {
    const late = [{ id: "p2", cardId: "c1", description: "X", totalAmount: 10, installments: 1, purchaseDate: "2026-12-20" }];
    expect(installmentsForCardMonth(late, card, "2026-12")).toEqual([]);
    expect(installmentsForCardMonth(late, card, "2027-01")).toHaveLength(1);
  });
});

describe("cardStatementStartMonth", () => {
  it("padrão é 2026-11", () => expect(cardStatementStartMonth({})).toBe("2026-11"));
  it("usa a configuração válida", () => expect(cardStatementStartMonth({ settings: { cardStatementStartMonth: "2026-09" } })).toBe("2026-09"));
  it("valor inválido volta ao padrão", () => {
    expect(cardStatementStartMonth({ settings: { cardStatementStartMonth: "abc" } })).toBe("2026-11");
    expect(cardStatementStartMonth(null)).toBe("2026-11");
  });
});

describe("defaultPurchaseDate", () => {
  it("mês atual usa hoje", () => expect(defaultPurchaseDate("2026-12", "2026-12-09")).toBe("2026-12-09"));
  it("outro mês usa o dia 1", () => expect(defaultPurchaseDate("2026-11", "2026-12-09")).toBe("2026-11-01"));
});

describe("buildCardStatements", () => {
  const base = () => ({
    cards: [{ id: "c1", profileKey: "p1", name: "Nubank", closingDay: 10, dueDay: 15, active: true }],
    cardPurchases: [{ id: "p1", cardId: "c1", description: "TV", totalAmount: 100, installments: 3, purchaseDate: "2026-11-01" }],
    paidStatements: {},
    transactions: [],
  });
  it("regressão: mesmos valores, datas e ids do algoritmo antigo para dados atuais", () => {
    const rows = buildCardStatements(base());
    expect(rows.map((r) => [r.id, r.amount, r.date])).toEqual([
      ["card-statement-c1-2026-11", 33.33, "2026-11-15"],
      ["card-statement-c1-2026-12", 33.33, "2026-12-15"],
      ["card-statement-c1-2027-01", 33.34, "2027-01-15"],
    ]);
    expect(rows[0]).toMatchObject({ profileKey: "p1", direction: "out", category: "Fatura de Cartão", description: "Cartão de Crédito • Nubank", cardId: "c1", statementMonth: "2026-11", isCardStatement: true, status: "pending", accountId: null, bank: "Nubank" });
  });
  it("duas compras no mesmo cartão e mês viram uma linha com a soma exata", () => {
    const d = base();
    d.cardPurchases = [
      { id: "a", cardId: "c1", description: "A", totalAmount: 0.1, installments: 1, purchaseDate: "2026-11-02" },
      { id: "b", cardId: "c1", description: "B", totalAmount: 0.2, installments: 1, purchaseDate: "2026-11-03" },
    ];
    const rows = buildCardStatements(d);
    expect(rows).toHaveLength(1);
    expect(rows[0].amount).toBe(0.3);
  });
  it("cartão arquivado continua gerando a fatura", () => {
    const d = base(); d.cards[0].active = false;
    expect(buildCardStatements(d)).toHaveLength(3);
  });
  it("meses antes do corte não geram fatura", () => {
    const d = base(); d.cardPurchases[0].purchaseDate = "2026-09-01";
    expect(buildCardStatements(d).map((r) => r.statementMonth)).toEqual(["2026-11"]);
    d.settings = { cardStatementStartMonth: "2026-09" };
    expect(buildCardStatements(d).map((r) => r.statementMonth)).toEqual(["2026-09", "2026-10", "2026-11"]);
  });
  it("status paid vem de paidStatements", () => {
    const d = base(); d.paidStatements = { "c1-2026-12": true };
    expect(buildCardStatements(d).map((r) => r.status)).toEqual(["pending", "paid", "pending"]);
  });
  it("cartão do perfil p3 não gera fatura", () => {
    const d = base(); d.cards[0].profileKey = "p3";
    expect(buildCardStatements(d)).toEqual([]);
  });
});

describe("withCardStatements e toggleStatementPaid", () => {
  const data = () => ({
    cards: [{ id: "c1", profileKey: "p1", name: "N", closingDay: 10, dueDay: 15 }],
    cardPurchases: [{ id: "p1", cardId: "c1", description: "TV", totalAmount: 10, installments: 1, purchaseDate: "2026-12-01" }],
    transactions: [{ id: "t1", direction: "in", amount: 1 }, { id: "old", isCardStatement: true }],
    paidStatements: {},
  });
  it("junta lançamentos manuais e faturas, descartando faturas gravadas", () => {
    const out = withCardStatements(data());
    expect(out.transactions.map((t) => t.id)).toEqual(["t1", "card-statement-c1-2026-12"]);
  });
  it("toggleStatementPaid alterna e volta ao estado original", () => {
    const once = toggleStatementPaid(data(), "c1", "2026-12");
    expect(once.paidStatements).toEqual({ "c1-2026-12": true });
    expect(toggleStatementPaid(once, "c1", "2026-12").paidStatements).toEqual({});
  });
});

describe("setCardActive e deleteCardWithPurchases", () => {
  const data = () => ({
    cards: [{ id: "c1", name: "A", active: true }, { id: "c2", name: "B", active: true }],
    cardPurchases: [{ id: "p1", cardId: "c1" }, { id: "p2", cardId: "c2" }, { id: "p3", cardId: "c1" }],
    paidStatements: { "c1-2026-12": true, "c2-2026-12": true },
  });
  it("arquivar não mexe em compras nem em faturas pagas", () => {
    const out = setCardActive(data(), "c1", false);
    expect(out.cards.find((c) => c.id === "c1").active).toBe(false);
    expect(out.cards.find((c) => c.id === "c2").active).toBe(true);
    expect(out.cardPurchases).toHaveLength(3);
    expect(out.paidStatements).toEqual(data().paidStatements);
  });
  it("reativar volta active para true", () => {
    expect(setCardActive(setCardActive(data(), "c1", false), "c1", true).cards[0].active).toBe(true);
  });
  it("excluir de vez remove cartão, compras e marcas de pago só dele", () => {
    const out = deleteCardWithPurchases(data(), "c1");
    expect(out.cards.map((c) => c.id)).toEqual(["c2"]);
    expect(out.cardPurchases.map((p) => p.id)).toEqual(["p2"]);
    expect(out.paidStatements).toEqual({ "c2-2026-12": true });
  });
});

describe("pagamentos parciais da fatura", () => {
  const withPayments = (payments, extra = {}) => ({
    cards: [{ id: "c1", profileKey: "p1", name: "Nubank", closingDay: 10, dueDay: 15, active: true }],
    cardPurchases: [{ id: "p1", cardId: "c1", description: "TV", totalAmount: 1000, installments: 1, purchaseDate: "2026-12-01" }],
    paidStatements: {},
    transactions: [],
    statementPayments: payments,
    ...extra,
  });
  const pay = (id, date, amount, over = {}) => ({ id, cardId: "c1", month: "2026-12", date, amount, ...over });

  it("sem pagamentos a fatura é uma linha pendente com o valor cheio", () => {
    const rows = buildCardStatements(withPayments([]));
    expect(rows.map((r) => [r.id, r.amount, r.status, r.date])).toEqual([["card-statement-c1-2026-12", 1000, "pending", "2026-12-15"]]);
    expect(rows[0].hasPayments).toBeFalsy();
  });

  it("um pagamento vira linha paga na data dele e o resto fica pendente no vencimento", () => {
    const rows = buildCardStatements(withPayments([pay("a", "2026-12-10", 400)]));
    expect(rows.map((r) => [r.id, r.amount, r.status, r.date])).toEqual([
      ["card-payment-a", 400, "paid", "2026-12-10"],
      ["card-statement-c1-2026-12", 600, "pending", "2026-12-15"],
    ]);
    expect(rows[0]).toMatchObject({ isCardStatement: true, isStatementPayment: true, paymentId: "a", cardId: "c1", statementMonth: "2026-12", direction: "out", category: "Fatura de Cartão", profileKey: "p1", description: "Pagamento de fatura • Nubank" });
    expect(rows[1].hasPayments).toBe(true);
  });

  it("dois pagamentos e o resto", () => {
    const rows = buildCardStatements(withPayments([pay("b", "2026-12-12", 100), pay("a", "2026-12-10", 400)]));
    expect(rows.map((r) => [r.id, r.amount])).toEqual([["card-payment-a", 400], ["card-payment-b", 100], ["card-statement-c1-2026-12", 500]]);
  });

  it("pagamentos que fecham o total não deixam linha pendente", () => {
    const rows = buildCardStatements(withPayments([pay("a", "2026-12-10", 400), pay("b", "2026-12-20", 600)]));
    expect(rows.map((r) => [r.id, r.status])).toEqual([["card-payment-a", "paid"], ["card-payment-b", "paid"]]);
  });

  it("pagamentos acima do total (compra apagada depois) não quebram: sem linha pendente e com sobra", () => {
    const d = withPayments([pay("a", "2026-12-10", 400), pay("b", "2026-12-20", 700)]);
    expect(buildCardStatements(d).map((r) => r.id)).toEqual(["card-payment-a", "card-payment-b"]);
    expect(statementSummary(d, "c1", "2026-12")).toMatchObject({ totalCents: 100000, paidCents: 110000, remainingCents: 0, overpaidCents: 10000 });
  });

  it("mês só com pagamentos (todas as compras apagadas) ainda mostra os pagamentos", () => {
    const d = withPayments([pay("a", "2026-12-10", 400)]); d.cardPurchases = [];
    expect(buildCardStatements(d).map((r) => r.id)).toEqual(["card-payment-a"]);
    expect(statementSummary(d, "c1", "2026-12")).toMatchObject({ totalCents: 0, remainingCents: 0, overpaidCents: 40000 });
  });

  it("fatura marcada como paga (paidStatements) vale só como pago no vencimento, sem contar pagamentos", () => {
    const d = withPayments([pay("a", "2026-12-10", 400)], { paidStatements: { "c1-2026-12": true } });
    expect(buildCardStatements(d).map((r) => [r.id, r.amount, r.status, r.date])).toEqual([["card-statement-c1-2026-12", 1000, "paid", "2026-12-15"]]);
    expect(statementSummary(d, "c1", "2026-12")).toMatchObject({ legacyPaid: true, remainingCents: 0, overpaidCents: 0, paidCents: 100000 });
  });

  it("pagamento de outro cartão ou de outro mês não entra", () => {
    const d = withPayments([pay("a", "2026-12-10", 400, { cardId: "c2" }), pay("b", "2027-01-10", 50, { month: "2027-01" })]);
    expect(buildCardStatements(d).filter((r) => r.cardId === "c1" && r.statementMonth === "2026-12").map((r) => r.id)).toEqual(["card-statement-c1-2026-12"]);
    expect(statementPaymentsFor(d, "c1", "2026-12")).toEqual([]);
  });

  it("soma em centavos sem erro de ponto flutuante", () => {
    const d = withPayments([pay("a", "2026-12-10", 0.1), pay("b", "2026-12-11", 0.1), pay("c", "2026-12-12", 0.1), pay("d", "2026-12-13", 0.7)]);
    d.cardPurchases[0].totalAmount = 1;
    const sum = statementSummary(d, "c1", "2026-12");
    expect(sum).toMatchObject({ paidCents: 100, remainingCents: 0, overpaidCents: 0 });
    expect(buildCardStatements(d).some((r) => r.status === "pending")).toBe(false);
  });

  it("statementPaymentsFor ordena por data e depois por id", () => {
    const d = withPayments([pay("b", "2026-12-10", 1), pay("a", "2026-12-10", 1), pay("c", "2026-12-05", 1)]);
    expect(statementPaymentsFor(d, "c1", "2026-12").map((p) => p.id)).toEqual(["c", "a", "b"]);
  });

  it("deleteCardWithPurchases apaga os pagamentos do cartão e preserva os de outro", () => {
    const d = withPayments([pay("a", "2026-12-10", 400), pay("z", "2026-12-10", 5, { cardId: "c2" })]);
    expect(deleteCardWithPurchases(d, "c1").statementPayments.map((p) => p.id)).toEqual(["z"]);
  });
});

describe("validateStatementPayment", () => {
  const data = () => ({
    cards: [{ id: "c1", profileKey: "p1", name: "Nubank", closingDay: 10, dueDay: 15, active: true }],
    cardPurchases: [{ id: "p1", cardId: "c1", description: "TV", totalAmount: 1000, installments: 1, purchaseDate: "2026-12-01" }],
    paidStatements: {},
    statementPayments: [{ id: "a", cardId: "c1", month: "2026-12", date: "2026-12-10", amount: 400 }],
  });
  const v = (over) => validateStatementPayment(data(), { cardId: "c1", month: "2026-12", date: "2026-12-20", amount: "100", ...over });

  it("aceita valor menor que o restante e devolve o número em reais", () => {
    expect(v({ amount: "100.50" })).toEqual({ ok: true, amount: 100.5 });
    expect(v({ amount: 100 })).toEqual({ ok: true, amount: 100 });
  });
  it("aceita exatamente o restante", () => expect(v({ amount: "600" })).toEqual({ ok: true, amount: 600 }));
  it.each([["zero", "0"], ["negativo", "-5"], ["texto", "abc"], ["vazio", ""], ["3 casas", "10.005"]])("recusa valor %s", (_n, amount) => {
    const r = v({ amount });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/Valor inválido/);
  });
  it.each([["inexistente", "2026-02-31"], ["vazia", ""], ["texto", "ontem"]])("recusa data %s", (_n, date) => {
    const r = v({ date });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/Data inválida/);
  });
  it("recusa valor acima do que falta e diz quanto falta", () => {
    const r = v({ amount: "600.01" });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/passa do que falta/);
    expect(r.error).toMatch(/600/);
  });
  it("ao editar, o próprio pagamento não conta como já pago", () => {
    expect(v({ amount: "1000", ignoreId: "a" })).toEqual({ ok: true, amount: 1000 });
    expect(v({ amount: "1000.01", ignoreId: "a" }).ok).toBe(false);
  });
  it("fatura já marcada como paga não aceita pagamento", () => {
    const d = data(); d.paidStatements = { "c1-2026-12": true };
    const r = validateStatementPayment(d, { cardId: "c1", month: "2026-12", date: "2026-12-20", amount: "1" });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/já está paga/);
  });
});

