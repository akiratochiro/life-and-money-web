import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import {
  cardLabel, useArchiveCard, useCardInvoice, useCardInvoices, useCards, useDeleteCard, useDeleteInvoicePayment, usePayInvoice,
  useUpdateCard, type Card, type InvoiceSummary,
} from "./cardsApi";
import { CardForm } from "./CardForm";
import { INVOICE_STATUS, usedShare } from "./invoiceStatus";
import { useCategories } from "../categories/categoriesApi";
import { CategoryTile } from "../categories/CategoryGlyph";
import { Badge } from "../../shared/ui/Badge";
import { BottomSheet } from "../../shared/ui/BottomSheet";
import { EmptyState } from "../../shared/ui/EmptyState";
import { Money } from "../../shared/ui/Money";
import { MoneyField } from "../../shared/ui/MoneyField";
import { PendingLabel } from "../../shared/ui/PendingLabel";
import { formatDate, monthLabel, shortMonthName, todayIso } from "../../shared/lib/dates";
import { toCents } from "../../shared/lib/money";

/**
 * Um cartão (decisão 42): o limite, as faturas em fila (anteriores, a atual e as próximas) e a fatura escolhida,
 * com os itens, as parcelas ("Parcela 2 de 10"), os pagamentos e o pagar.
 */
export function CardPage() {
  const cardId = Number(useParams().cardId);
  const cards = useCards();
  const card = cards.data?.find((item) => item.id === cardId);

  if (cards.isPending) return <div className="h-48 motion-safe:animate-pulse rounded-card bg-sunken" aria-label="Carregando o cartão" />;
  if (!card) {
    return (
      <EmptyState action={<Link to="/cards" className="font-bold text-link">Ver os cartões</Link>}>Cartão não encontrado.</EmptyState>
    );
  }
  return <CardDetail key={card.id} card={card} />;
}

function CardDetail({ card }: { card: Card }) {
  const [params, setParams] = useSearchParams();
  const invoices = useCardInvoices(card.id);
  const month = params.get("month") ?? card.currentInvoice.month;
  const [editing, setEditing] = useState(false);
  const over = card.available < 0;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <Link to="/cards" className="-my-2 flex min-h-11 items-center self-start text-sm font-bold text-link">← Cartões</Link>
        <div className="flex items-center justify-between gap-3">
          <h1 className="truncate font-display text-2xl font-semibold">{cardLabel(card)}</h1>
          <Badge tone="saving">{card.kind === "VIRTUAL" ? "Virtual" : "Físico"}</Badge>
        </div>
        <p className="text-sm text-text-muted">Fecha todo dia {card.closingDay} · vence todo dia {card.dueDay}</p>
      </header>

      <section aria-label="Limite" className="flex flex-col gap-2 rounded-card bg-surface p-5 shadow-card">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-text-muted">Limite disponível</span>
          <Money value={card.available} className={`font-display text-2xl font-bold ${over ? "text-danger-strong" : ""}`} />
        </div>
        <span className="block h-2.5 rounded-full bg-track" aria-hidden="true">
          <span className={`block h-full rounded-full ${over ? "bg-danger" : "bg-expense"}`} style={{ width: `${usedShare(card.used, card.limit)}%` }} />
        </span>
        <p className="text-sm text-text-soft">
          <Money value={card.used} /> usados de <Money value={card.limit} />, contando as parcelas das próximas faturas.
        </p>
      </section>

      <InvoiceStrip invoices={invoices.data ?? []} current={card.currentInvoice.month} selected={month}
        onSelect={(next) => setParams({ month: next }, { replace: true })} />

      <InvoiceDetail cardId={card.id} month={month} />

      <CardActions card={card} onEdit={() => setEditing(true)} />

      <BottomSheet title="Editar cartão" open={editing} onClose={() => setEditing(false)}>
        {editing && <EditCard card={card} onDone={() => setEditing(false)} />}
      </BottomSheet>
    </div>
  );
}

/** A fila das faturas: um toque escolhe; a atual vem marcada e trazida para a vista. */
function InvoiceStrip({ invoices, current, selected, onSelect }: {
  invoices: InvoiceSummary[]; current: string; selected: string; onSelect: (month: string) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    strip.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ block: "nearest", inline: "center" });
  }, [selected, invoices.length]);

  if (invoices.length === 0) return null;
  return (
    <div ref={strip} role="group" aria-label="Faturas" className="-mx-gutter flex gap-2 overflow-x-auto px-gutter pb-1">
      {invoices.map((invoice) => {
        const active = invoice.month === selected;
        return (
          <button key={invoice.month} type="button" aria-pressed={active} onClick={() => onSelect(invoice.month)}
            className={`flex min-h-14 shrink-0 flex-col items-center justify-center rounded-2xl px-4 py-2 text-sm transition active:scale-95 ${
              active ? "bg-surface font-bold text-text shadow-clay-sm" : "bg-sunken text-text-muted"
            }`}>
            <span className="capitalize">{shortMonthName(invoice.month)}{invoice.month === current ? " · atual" : ""}</span>
            <Money value={invoice.total} className="text-xs" />
          </button>
        );
      })}
    </div>
  );
}

function InvoiceDetail({ cardId, month }: { cardId: number; month: string }) {
  const invoice = useCardInvoice(cardId, month);
  const categories = useCategories(true);
  const undo = useDeleteInvoicePayment(cardId);
  const [paying, setPaying] = useState(false);

  if (invoice.isPending) return <div className="h-40 motion-safe:animate-pulse rounded-card bg-sunken" aria-label="Carregando a fatura" />;
  if (invoice.isError) return <p role="alert" className="text-sm font-semibold text-danger-strong">{invoice.error.message}</p>;

  const { summary, items, payments } = invoice.data;
  const status = INVOICE_STATUS[summary.status];
  const partial = summary.paid > 0 && summary.remaining > 0;
  const categoryById = new Map((categories.data ?? []).map((category) => [category.id, category]));

  return (
    <section aria-label={`Fatura de ${monthLabel(month)}`} className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-base font-semibold">Fatura de {monthLabel(month)}</h2>
          <span className="text-xs text-text-muted">fecha {formatDate(summary.closingDate)} · vence {formatDate(summary.dueDate)}</span>
        </div>
        <Badge tone={status.tone}>{partial && summary.status !== "OPEN" ? "Paga em parte" : status.label}</Badge>
      </div>

      <dl className="grid grid-cols-3 gap-2">
        <Figure label="Total" value={summary.total} />
        <Figure label="Pago" value={summary.paid} />
        <Figure label="Falta" value={summary.remaining} strong />
      </dl>

      {summary.remaining > 0 && (
        <button type="button" onClick={() => setPaying(true)}
          className="h-12 rounded-full bg-accent font-bold text-on-accent shadow-clay-accent transition active:scale-95">
          {summary.status === "OPEN" ? "Adiantar pagamento" : "Pagar fatura"}
        </button>
      )}

      {items.length === 0 ? (
        <p className="text-sm text-text-soft">Nenhuma compra nesta fatura.</p>
      ) : (
        <ul aria-label="Compras da fatura" className="flex flex-col">
          {items.map((item) => {
            const category = categoryById.get(item.categoryId);
            return (
              <li key={item.transactionId} className="flex min-h-14 items-center gap-3 border-b border-line py-2 last:border-b-0">
                {category ? <CategoryTile color={category.color} icon={category.icon} /> : <span className="h-10 w-10 shrink-0 rounded-2xl bg-sunken" />}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{item.description || category?.name || "Compra"}</span>
                  <span className="text-xs text-text-muted">
                    {formatDate(item.date)}
                    {item.installmentCount > 1 && ` · Parcela ${item.installmentNumber} de ${item.installmentCount}`}
                  </span>
                </span>
                <Money value={item.amount} className="shrink-0 font-semibold" />
              </li>
            );
          })}
        </ul>
      )}

      {payments.length > 0 && (
        <div className="flex flex-col gap-1 rounded-2xl bg-sunken p-3">
          <h3 className="text-sm font-semibold text-text-muted">Pagamentos</h3>
          {undo.error && <p role="alert" className="text-sm font-semibold text-danger-strong">{undo.error.message}</p>}
          {payments.map((payment) => (
            <div key={payment.id} className="flex min-h-11 items-center justify-between gap-2 text-sm">
              <span>{formatDate(payment.paidOn)}</span>
              <span className="flex items-center gap-1">
                <Money value={payment.amount} className="font-semibold" />
                <button type="button" disabled={undo.isPending} onClick={() => undo.mutate({ month, paymentId: payment.id })}
                  aria-label={`Desfazer pagamento de ${formatDate(payment.paidOn)}`}
                  className="flex min-h-11 items-center px-2 text-sm font-bold text-text-muted disabled:opacity-60">
                  Desfazer
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      <BottomSheet title="Pagar fatura" open={paying} onClose={() => setPaying(false)}>
        {paying && <PayInvoice cardId={cardId} month={month} remaining={summary.remaining} onDone={() => setPaying(false)} />}
      </BottomSheet>
    </section>
  );
}

function Figure({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs font-semibold text-text-muted">{label}</dt>
      <dd className={`m-0 ${strong ? "font-extrabold" : "font-bold"}`}><Money value={value} /></dd>
    </div>
  );
}

function PayInvoice({ cardId, month, remaining, onDone }: { cardId: number; month: string; remaining: number; onDone: () => void }) {
  const pay = usePayInvoice(cardId);
  const [cents, setCents] = useState(toCents(remaining));
  const [paidOn, setPaidOn] = useState(todayIso());

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    pay.mutate({ month, amount: cents / 100, paidOn }, { onSuccess: onDone });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
      <MoneyField label="Valor pago" cents={cents} onChange={setCents}
        hint="O valor sai do seu saldo atual, e as compras desta fatura deixam de contar em Compras no crédito." />
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-text-muted">Pago em</span>
        <input type="date" value={paidOn} max={todayIso()} onChange={(e) => setPaidOn(e.target.value)}
          className="h-14 rounded-2xl border border-line bg-sunken px-4 text-base text-text outline-none focus:border-accent [color-scheme:light]" />
      </label>
      {pay.error && <p role="alert" className="text-sm font-semibold text-danger-strong">{pay.error.message}</p>}
      <button type="submit" disabled={cents <= 0 || !paidOn || pay.isPending}
        className="h-14 rounded-full bg-accent font-bold text-on-accent shadow-clay-accent transition active:scale-95 disabled:opacity-60">
        <PendingLabel pending={pay.isPending} pendingText="Pagando…">Registrar pagamento</PendingLabel>
      </button>
    </form>
  );
}

function EditCard({ card, onDone }: { card: Card; onDone: () => void }) {
  const update = useUpdateCard();
  return (
    <CardForm initial={card} submitLabel="Salvar alterações" pending={update.isPending} error={update.error}
      onSubmit={(body) => update.mutate({ cardId: card.id, body }, { onSuccess: onDone })} onCancel={onDone} />
  );
}

function CardActions({ card, onEdit }: { card: Card; onEdit: () => void }) {
  const archive = useArchiveCard();
  const remove = useDeleteCard();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const error = archive.error ?? remove.error;

  return (
    <div className="flex flex-col gap-2">
      {error && <p role="alert" className="text-sm font-semibold text-danger-strong">{error.message}</p>}
      {confirming ? (
        <div className="flex flex-col gap-3 rounded-2xl bg-sunken p-4">
          <p className="text-sm text-text-soft">Excluir {cardLabel(card)}? Só dá para excluir um cartão sem compras; com histórico, arquive.</p>
          <div className="flex gap-2">
            <button type="button" disabled={remove.isPending}
              onClick={() => remove.mutate(card.id, { onSuccess: () => navigate("/cards") })}
              className="h-11 flex-1 rounded-full bg-danger-strong font-bold text-on-accent disabled:opacity-60">
              <PendingLabel pending={remove.isPending} pendingText="Excluindo…">Excluir cartão</PendingLabel>
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="h-11 flex-1 rounded-full bg-surface font-bold text-text">Voltar</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-1">
          <button type="button" onClick={onEdit} className="flex min-h-11 items-center px-3 text-sm font-bold text-link">Editar</button>
          <button type="button" disabled={archive.isPending} onClick={() => archive.mutate({ cardId: card.id, archived: !card.archived })}
            className="flex min-h-11 items-center px-3 text-sm font-bold text-text-muted disabled:opacity-60">
            {card.archived ? "Reativar" : "Arquivar"}
          </button>
          <button type="button" onClick={() => setConfirming(true)} className="flex min-h-11 items-center px-3 text-sm font-bold text-danger-strong">
            Excluir
          </button>
        </div>
      )}
    </div>
  );
}
