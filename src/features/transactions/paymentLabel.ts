import { cardLabel, type Card } from "../cards/cardsApi";
import type { Transaction } from "./transactionsApi";

/**
 * Como a transação foi paga, para a linha do extrato (decisão 42): nada na conta (o de sempre), "Débito", ou
 * o cartão e a parcela no crédito ("Crédito •••• 1234 · Parcela 2 de 10").
 */
export function paymentLabel(transaction: Transaction, cards: Card[] | undefined): string | undefined {
  if (transaction.paymentMethod === "DEBIT") return "Débito";
  if (transaction.paymentMethod !== "CREDIT") return undefined;
  const card = cards?.find((item) => item.id === transaction.cardId);
  const parts = [card ? `Crédito ${cardLabel(card)}` : "Crédito"];
  if ((transaction.installmentCount ?? 1) > 1) {
    parts.push(`Parcela ${transaction.installmentNumber} de ${transaction.installmentCount}`);
  }
  return parts.join(" · ");
}
