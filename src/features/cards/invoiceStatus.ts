import type { BadgeTone } from "../../shared/ui/Badge";
import type { InvoiceSummary } from "./cardsApi";

/** O status por texto além da cor, como nas contas. */
export const INVOICE_STATUS: Record<InvoiceSummary["status"], { label: string; tone: BadgeTone }> = {
  OPEN: { label: "Aberta", tone: "saving" },
  CLOSED: { label: "Fechada", tone: "warning" },
  PAID: { label: "Paga", tone: "income" },
  OVERDUE: { label: "Vencida", tone: "danger" },
};

/** A barra do limite: quanto do limite já está comprometido, de 0 a 100. */
export function usedShare(used: number, limit: number): number {
  return limit > 0 ? Math.min(100, Math.max(0, (used / limit) * 100)) : 0;
}
