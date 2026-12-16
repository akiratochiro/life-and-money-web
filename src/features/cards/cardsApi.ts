import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../../shared/api/client";
import { expectNoContent, unwrap } from "../../shared/api/problem";
import type { components } from "../../shared/api/schema";
import { useInvalidate } from "../../shared/api/invalidation";

export type Card = components["schemas"]["CardResponse"];
export type CardInput = components["schemas"]["CardRequest"];
export type InvoiceSummary = components["schemas"]["CardInvoiceSummary"];
export type Invoice = components["schemas"]["CardInvoiceResponse"];
export type InvoiceItem = Invoice["items"][number];

/** "Roxinho •••• 1234" ou "•••• 1234". */
export function cardLabel(card: Pick<Card, "nickname" | "lastDigits">): string {
  return `${card.nickname ? `${card.nickname} ` : ""}•••• ${card.lastDigits}`;
}

export function useCards() {
  return useQuery({ queryKey: ["cards"], queryFn: () => unwrap(api.GET("/cards")) });
}

export function useCardInvoices(cardId: number) {
  return useQuery({
    queryKey: ["cards", cardId, "invoices"],
    queryFn: () => unwrap(api.GET("/cards/{cardId}/invoices", { params: { path: { cardId } } })),
  });
}

export function useCardInvoice(cardId: number, month: string | undefined) {
  return useQuery({
    queryKey: ["cards", cardId, "invoices", month],
    queryFn: () => unwrap(api.GET("/cards/{cardId}/invoices/{month}", { params: { path: { cardId, month: month! } } })),
    enabled: month !== undefined,
  });
}

function useCardMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>, change: "card" | "invoicePayment" = "card") {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: fn, onSuccess: () => invalidate(change) });
}

export function useCreateCard() {
  return useCardMutation((body: CardInput) => unwrap(api.POST("/cards", { body })));
}

export function useUpdateCard() {
  return useCardMutation(({ cardId, body }: { cardId: number; body: CardInput }) =>
    unwrap(api.PUT("/cards/{cardId}", { params: { path: { cardId } }, body })),
  );
}

export function useArchiveCard() {
  return useCardMutation(({ cardId, archived }: { cardId: number; archived: boolean }) =>
    unwrap(archived
      ? api.POST("/cards/{cardId}/archive", { params: { path: { cardId } } })
      : api.POST("/cards/{cardId}/unarchive", { params: { path: { cardId } } })),
  );
}

export function useDeleteCard() {
  return useCardMutation((cardId: number) => expectNoContent(api.DELETE("/cards/{cardId}", { params: { path: { cardId } } })));
}

export function usePayInvoice(cardId: number) {
  return useCardMutation(
    ({ month, amount, paidOn }: { month: string; amount?: number; paidOn?: string }) =>
      unwrap(api.POST("/cards/{cardId}/invoices/{month}/payments", { params: { path: { cardId, month } }, body: { amount, paidOn } })),
    "invoicePayment",
  );
}

export function useDeleteInvoicePayment(cardId: number) {
  return useCardMutation(
    ({ month, paymentId }: { month: string; paymentId: number }) =>
      unwrap(api.DELETE("/cards/{cardId}/invoices/{month}/payments/{paymentId}", { params: { path: { cardId, month, paymentId } } })),
    "invoicePayment",
  );
}
