import { useState } from "react";
import { Link } from "react-router";
import { cardLabel, useCards, useCreateCard, type Card } from "./cardsApi";
import { CardForm } from "./CardForm";
import { INVOICE_STATUS, usedShare } from "./invoiceStatus";
import { Badge } from "../../shared/ui/Badge";
import { BottomSheet } from "../../shared/ui/BottomSheet";
import { EmptyState } from "../../shared/ui/EmptyState";
import { Money } from "../../shared/ui/Money";
import { PlusIcon } from "../../shared/ui/icons";
import { formatDate } from "../../shared/lib/dates";

/** Minha conta → Cartões (decisão 42): cada cartão com o limite usado e a fatura atual. */
export function CardsPage() {
  const cards = useCards();
  const create = useCreateCard();
  const [creating, setCreating] = useState(false);
  const list = cards.data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <Link to="/account" className="-my-2 flex min-h-11 items-center self-start text-sm font-bold text-link">← Minha conta</Link>
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-semibold">Cartões</h1>
          <button type="button" onClick={() => setCreating(true)}
            className="flex h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-bold text-text shadow-clay-sm transition active:scale-95">
            <PlusIcon width={18} height={18} />
            Novo cartão
          </button>
        </div>
      </header>

      {cards.isPending ? (
        <div className="h-40 motion-safe:animate-pulse rounded-card bg-sunken" aria-label="Carregando os cartões" />
      ) : list.length === 0 ? (
        <EmptyState action={
          <button type="button" onClick={() => setCreating(true)} className="-my-2 flex min-h-11 items-center text-sm font-bold text-link">
            Cadastrar o primeiro cartão
          </button>
        }>
          Cadastre seu cartão de crédito para lançar compras parceladas, acompanhar a fatura e ver quanto do limite já foi usado.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((card) => <CardItem key={card.id} card={card} />)}
        </ul>
      )}

      <BottomSheet title="Novo cartão" open={creating} onClose={() => setCreating(false)}>
        {creating && (
          <CardForm submitLabel="Cadastrar cartão" pending={create.isPending} error={create.error}
            onSubmit={(body) => create.mutate(body, { onSuccess: () => setCreating(false) })} onCancel={() => setCreating(false)} />
        )}
      </BottomSheet>
    </div>
  );
}

function CardItem({ card }: { card: Card }) {
  const invoice = card.currentInvoice;
  const status = INVOICE_STATUS[invoice.status];
  const over = card.available < 0;
  return (
    <li>
      <Link to={`/cards/${card.id}`}
        className={`flex flex-col gap-3 rounded-card bg-surface p-5 shadow-card transition active:scale-[0.99] ${card.archived ? "opacity-70" : ""}`}>
        <span className="flex items-center justify-between gap-2">
          <span className="truncate font-bold">{cardLabel(card)}</span>
          <span className="flex shrink-0 gap-1">
            <Badge tone="saving">{card.kind === "VIRTUAL" ? "Virtual" : "Físico"}</Badge>
            {card.archived && <Badge tone="warning">Arquivado</Badge>}
          </span>
        </span>
        <span className="flex flex-col gap-1.5">
          <span className="flex justify-between text-sm text-text-soft">
            <span>Limite usado</span>
            <span><Money value={card.used} /> de <Money value={card.limit} /></span>
          </span>
          <span className="block h-2.5 rounded-full bg-track" aria-hidden="true">
            <span className={`block h-full rounded-full ${over ? "bg-danger" : "bg-expense"}`} style={{ width: `${usedShare(card.used, card.limit)}%` }} />
          </span>
          <span className={`text-sm font-semibold ${over ? "text-danger-strong" : "text-text-soft"}`}>
            {over ? <>Passou do limite em <Money value={-card.available} /></> : <>Disponível: <Money value={card.available} /></>}
          </span>
        </span>
        <span className="flex items-center justify-between gap-2 rounded-2xl bg-sunken px-4 py-3">
          <span className="flex flex-col">
            <span className="text-sm text-text-soft">Fatura atual</span>
            <span className="text-xs text-text-muted">fecha {formatDate(invoice.closingDate)} · vence {formatDate(invoice.dueDate)}</span>
          </span>
          <span className="flex flex-col items-end gap-1">
            <Money value={invoice.total} className="font-extrabold" />
            <Badge tone={status.tone}>{status.label}</Badge>
          </span>
        </span>
      </Link>
    </li>
  );
}
