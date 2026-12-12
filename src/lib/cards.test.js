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

describe("pagamentos parciais de fatura", () => {
  const pay = (id, amount, date = "2026-11-10", extra = {}) => ({ id, cardId: "c1", month: "2026-11", date, amount, ...extra });
  const data = (payments = [], paid = {}) => ({
    cards: [{ id: "c1", profileKey: "p1", name: "Nubank", closingDay: 10, dueDay: 15, active: true }, { id: "c2", profileKey: "p2", name: "Outro", closingDay: 10, dueDay: 15, active: true }],
    cardPurchases: [{ id: "p1", cardId: "c1", description: "TV", totalAmount: 1000, installments: 1, purchaseDate: "2026-11-01" }],
    statementPayments: payments,
    paidStatements: paid,
    transactions: [],
  });
  const rowsOf = (d) => buildCardStatements(d).filter((r) => r.statementMonth === "2026-11");

  it("sem pagamento: uma linha pendente com o total, igual a hoje", () => {
    const rows = rowsOf(data());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "card-statement-c1-2026-11", amount: 1000, status: "pending", date: "2026-11-15" });
    expect(rows[0].hasPayments).toBeUndefined();
  });
  it("dois pagamentos: linhas pagas nas datas deles e pendente com o resto no vencimento", () => {
    const rows = rowsOf(data([pay("a", 400, "2026-11-10"), pay("b", 100, "2026-11-12")]));
    expect(rows.map((r) => [r.id, r.status, r.date, r.amount])).toEqual([
      ["card-payment-a", "paid", "2026-11-10", 400],
      ["card-payment-b", "paid", "2026-11-12", 100],
      ["card-statement-c1-2026-11", "pending", "2026-11-15", 500],
    ]);
    expect(rows[0]).toMatchObject({ isCardStatement: true, isStatementPayment: true, paymentId: "a", cardId: "c1", statementMonth: "2026-11", description: "Pagamento de fatura • Nubank", direction: "out", category: "Fatura de Cartão", profileKey: "p1", bank: "Nubank" });
    expect(rows[2].hasPayments).toBe(true);
  });
  it("pagamentos somando o total: sem linha pendente", () => {
    const rows = rowsOf(data([pay("a", 400), pay("b", 600, "2026-11-20")]));
    expect(rows.map((r) => r.id)).toEqual(["card-payment-a", "card-payment-b"]);
  });
  it("pagamentos passando do total: sem linha pendente e Pago a mais no resumo", () => {
    const d = data([pay("a", 600), pay("b", 500)]);
    expect(rowsOf(d).every((r) => r.status === "paid")).toBe(true);
    expect(statementSummary(d, "c1", "2026-11")).toMatchObject({ totalCents: 100000, paidCents: 110000, remainingCents: 0, overpaidCents: 10000 });
  });
  it("fatura marcada como paga junto com pagamentos vale só o pago no vencimento", () => {
    const d = data([pay("a", 400)], { "c1-2026-11": true });
    const rows = rowsOf(d);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "card-statement-c1-2026-11", status: "paid", amount: 1000, date: "2026-11-15" });
    expect(statementSummary(d, "c1", "2026-11")).toMatchObject({ legacyPaid: true, totalCents: 100000, paidCents: 100000, remainingCents: 0, overpaidCents: 0 });
  });
  it("mês só com pagamentos (compras apagadas) gera as linhas de pagamento", () => {
    const d = data([pay("a", 50)]); d.cardPurchases = [];
    expect(rowsOf(d).map((r) => [r.id, r.amount])).toEqual([["card-payment-a", 50]]);
    expect(statementSummary(d, "c1", "2026-11")).toMatchObject({ totalCents: 0, paidCents: 5000, remainingCents: 0, overpaidCents: 5000 });
  });
  it("pagamento de cartão que não gera fatura (perfil p3) não vira linha", () => {
    const d = data([pay("a", 50, "2026-11-10", { cardId: "c3" })]);
    d.cards.push({ id: "c3", profileKey: "p3", name: "X", closingDay: 10, dueDay: 15 });
    expect(rowsOf(d).some((r) => r.paymentId === "a")).toBe(false);
  });
  it("soma em centavos sem erro de ponto flutuante: 3 x 0,10 + 0,70 = 1,00", () => {
    const d = data([pay("a", 0.1), pay("b", 0.1), pay("c", 0.1), pay("d", 0.7)]);
    d.cardPurchases[0].totalAmount = 1;
    expect(statementSummary(d, "c1", "2026-11")).toMatchObject({ paidCents: 100, remainingCents: 0, overpaidCents: 0 });
    expect(rowsOf(d).some((r) => r.status === "pending")).toBe(false);
  });
  it("statementPaymentsFor filtra por cartão e mês e ordena por data e id", () => {
    const d = data([pay("z", 1, "2026-11-10"), pay("b", 1, "2026-11-09"), pay("a", 1, "2026-11-10"), pay("o", 1, "2026-11-10", { cardId: "c2" }), pay("m", 1, "2026-11-10", { month: "2026-12" })]);
    expect(statementPaymentsFor(d, "c1", "2026-11").map((p) => p.id)).toEqual(["b", "a", "z"]);
  });
  it("statementSummary sem pagamento: tudo falta", () => {
    expect(statementSummary(data(), "c1", "2026-11")).toMatchObject({ totalCents: 100000, paidCents: 0, remainingCents: 100000, overpaidCents: 0, legacyPaid: false, payments: [] });
  });

  describe("validateStatementPayment", () => {
    const v = (over, d = data([pay("a", 400)])) => validateStatementPayment(d, { cardId: "c1", month: "2026-11", date: "2026-11-20", amount: 100, ...over });
    it("aceita valor e data válidos", () => expect(v({})).toEqual({ ok: true, amount: 100 }));
    it("aceita o restante exato", () => expect(v({ amount: "600" })).toEqual({ ok: true, amount: 600 }));
    it.each([[0], [-5], ["10.005"], ["abc"], [""], [null]])("recusa valor %s", (amount) => {
      const r = v({ amount });
      expect(r.ok).toBe(false);
      expect(r.error).toBe("Valor inválido");
    });
    it.each([["2026-02-31"], ["texto"], [""], ["2026-13-01"], [undefined]])("recusa data %s", (date) => {
      const r = v({ date });
      expect(r).toEqual({ ok: false, error: "Data inválida" });
    });
    it("recusa valor acima do que falta, com o restante na mensagem", () => {
      const r = v({ amount: 600.01 });
      expect(r.ok).toBe(false);
      expect(r.error).toMatch(/^O valor passa do que falta na fatura \(R\$ 600,00\)$/);
    });
    it("na edição ignora o próprio pagamento no restante", () => {
      expect(v({ amount: 1000, ignoreId: "a" })).toEqual({ ok: true, amount: 1000 });
      expect(v({ amount: 1000 }).ok).toBe(false);
    });
    it("fatura marcada como paga não aceita pagamento", () => {
      expect(v({ amount: 1 }, data([], { "c1-2026-11": true })).ok).toBe(false);
    });
  });

  it("deleteCardWithPurchases apaga os pagamentos do cartão e preserva os de outro", () => {
    const d = data([pay("a", 10), pay("b", 10, "2026-11-10", { cardId: "c2" })]);
    expect(deleteCardWithPurchases(d, "c1").statementPayments.map((p) => p.id)).toEqual(["b"]);
  });
});
