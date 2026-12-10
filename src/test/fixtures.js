import { migrateData } from "../dataConfig";

// Estado de exemplo (já migrado) usado nos testes de tela. Mês de referência: 2026-12.
export function sampleData() {
  return migrateData({
    transactions: [
      { id: "t1", profileKey: "p1", date: "2026-12-05", description: "Salário", category: "Salário", direction: "in", amount: 5000, status: "received", bank: "Carteira" },
    ],
    cards: [
      { id: "c1", profileKey: "p1", name: "Nubank Felipe", brand: "Visa", closingDay: 5, dueDay: 10, color: "#6B3FCA", active: true },
    ],
    cardPurchases: [
      { id: "cp1", cardId: "c1", profileKey: "p1", description: "Geladeira", category: "Compras", totalAmount: 100, installments: 3, purchaseDate: "2026-12-01" },
    ],
    investments: [
      { id: "i1", profileKey: "p1", description: "Tesouro Selic", category: "Renda fixa", institution: "XP", investedAmount: 1000, marketValue: 1100 },
    ],
    goals: [
      { id: "g1", profileKey: "p1", name: "Viagem", category: "Viagem", targetAmount: 5000, currentAmount: 1000 },
    ],
  });
}

export const emptyData = () => migrateData({});
