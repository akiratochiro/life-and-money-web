import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { useCategories, type CategoryType } from "../categories/categoriesApi";
import { useGoals } from "../goals/goalsApi";
import { cardLabel, useCards } from "../cards/cardsApi";
import { firstInstallment } from "./optimistic";
import type { TransactionInput } from "./transactionsApi";
import { ApiError } from "../../shared/api/problem";
import { AmountInput } from "../../shared/ui/AmountInput";
import { TextField } from "../../shared/ui/TextField";
import { Button } from "../../shared/ui/Button";
import { formatDate, todayIso, yesterdayIso } from "../../shared/lib/dates";
import { formatCents } from "../../shared/lib/money";
import { PendingLabel } from "../../shared/ui/PendingLabel";
import { CategoryTile } from "../categories/CategoryGlyph";
import { NewCategorySheet } from "../categories/NewCategorySheet";
import { PlusIcon } from "../../shared/ui/icons";

export type TransactionFormValues = {
  type: CategoryType;
  cents: number;
  categoryId: number | null;
  date: string;
  description: string;
  goalId: number | null;
  paymentMethod: PaymentMethod;
  cardId: number | null;
  installments: number;
};

type PaymentMethod = NonNullable<TransactionInput["paymentMethod"]>;

/** Decisão 42: Pix, dinheiro e transferência são "Conta"; o débito sai do saldo igual, e o crédito vai para a fatura. */
const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "ACCOUNT", label: "Conta ou Pix" },
  { value: "DEBIT", label: "Débito" },
  { value: "CREDIT", label: "Crédito" },
];

const TYPES: { value: CategoryType; label: string; dot: string }[] = [
  { value: "EXPENSE", label: "Saiu", dot: "bg-expense" },
  { value: "INCOME", label: "Entrou", dot: "bg-income" },
  { value: "SAVING", label: "Guardou", dot: "bg-saving" },
];

function chipClass(selected: boolean) {
  return `flex h-11 items-center gap-2 rounded-full px-4 text-sm font-bold transition active:scale-95 ${
    selected ? "bg-text text-on-accent" : "bg-surface text-text-soft hover:text-text"
  }`;
}

function errorMessageOf(error: Error | null): string | undefined {
  if (error instanceof ApiError && error.status === 409) return "Essa categoria foi arquivada. Escolha outra.";
  if (error instanceof ApiError && error.status === 422) return "Só lançamentos de poupança podem ir para uma meta.";
  return error?.message;
}

type Props = {
  initial?: Partial<TransactionFormValues>;
  submitLabel: string;
  pending: boolean;
  error: Error | null;
  onSubmit: (input: TransactionInput) => void;
  footer?: ReactNode;
  /** Tela cheia no celular: foco direto no valor e o botão preso na base, acima do teclado. */
  fullScreen?: boolean;
  /**
   * Valor e data vêm de outra feature (a retirada lançada, Fase 6) e são mudados lá: aparecem só para
   * leitura, com a explicação, e o tipo não muda. Categoria e descrição continuam editáveis.
   */
  locked?: ReactNode;
};

export function TransactionForm({ initial, submitLabel, pending, error, onSubmit, footer, fullScreen = false, locked }: Props) {
  const categories = useCategories(true);
  const goals = useGoals();
  const cards = useCards();

  const [type, setType] = useState<CategoryType>(initial?.type ?? "EXPENSE");
  const [cents, setCents] = useState(initial?.cents ?? 0);
  const [categoryId, setCategoryId] = useState<number | null>(initial?.categoryId ?? null);
  const [date, setDate] = useState(initial?.date ?? todayIso());
  const [description, setDescription] = useState(initial?.description ?? "");
  const [goalId, setGoalId] = useState<number | null>(initial?.goalId ?? null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(initial?.paymentMethod ?? "ACCOUNT");
  const [cardId, setCardId] = useState<number | null>(initial?.cardId ?? null);
  const [installments, setInstallments] = useState(initial?.installments ?? 1);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const activeCards = (cards.data ?? []).filter((card) => !card.archived || card.id === initial?.cardId);
  const credit = type === "EXPENSE" && paymentMethod === "CREDIT";
  // Poupança fica de fora: a categoria dela é quase sempre uma só, e criar meta é outro fluxo.
  const canCreateCategory = type === "EXPENSE" || type === "INCOME";

  const categoryOptions = (categories.data ?? []).filter(
    (category) => category.type === type && (!category.archived || category.id === initial?.categoryId),
  );
  const goalOptions = (goals.data ?? []).filter(
    (goal) => goal.status !== "REACHED" || goal.id === initial?.goalId,
  );
  const today = todayIso();
  const yesterday = yesterdayIso();

  function changeType(next: CategoryType) {
    setType(next);
    setCategoryId(null);
    setGoalId(null);
    if (next !== "EXPENSE") setPaymentMethod("ACCOUNT");
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (categoryId === null) {
      return;
    }
    onSubmit({
      categoryId,
      amount: cents / 100,
      transactionDate: date,
      description: description.trim() || undefined,
      goalId: type === "SAVING" ? (goalId ?? undefined) : undefined,
      paymentMethod: type === "EXPENSE" ? paymentMethod : "ACCOUNT",
      cardId: credit ? (cardId ?? undefined) : undefined,
      installments: credit ? installments : undefined,
    });
  }

  const errorMessage = errorMessageOf(error);
  const canSubmit = cents > 0 && categoryId !== null && (!credit || cardId !== null) && !pending;

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-col gap-7">
        {locked ? (
          <section aria-label="Valor e data" className="flex flex-col gap-1 rounded-2xl bg-surface p-4">
            <span className="font-display text-2xl font-bold tabular-nums">{formatCents(cents)}</span>
            <span className="text-sm text-text-soft">{formatDate(date)}</span>
            <div className="text-sm text-text-muted">{locked}</div>
          </section>
        ) : (
        <div role="group" aria-label="Tipo de transação" className="grid grid-cols-3 gap-1 rounded-full bg-surface p-1">
          {TYPES.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={type === option.value}
              onClick={() => changeType(option.value)}
              className={`flex h-11 items-center justify-center gap-2 rounded-full text-sm font-bold transition active:scale-95 ${
                type === option.value ? "bg-surface text-text shadow-clay-sm" : "text-text-muted"
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${option.dot}`} />
              {option.label}
            </button>
          ))}
        </div>
        )}

        {!locked && <AmountInput label="Valor" cents={cents} onChange={setCents} autoFocus={fullScreen} />}

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-sm font-semibold text-text-muted">Categoria</legend>
          {categories.isPending ? (
            <div className="h-11 w-2/3 motion-safe:animate-pulse rounded-full bg-surface" />
          ) : categoryOptions.length === 0 && !canCreateCategory ? (
            <p className="text-sm text-text-soft">
              Você não tem categorias desse tipo.{" "}
              <Link to="/categories" className="font-bold text-link">Criar categoria</Link>
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {categoryOptions.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={categoryId === category.id}
                  onClick={() => setCategoryId(category.id)}
                  className={`${chipClass(categoryId === category.id)} pl-1.5`}
                >
                  <CategoryTile color={category.color} icon={category.icon} size="sm" />
                  {category.name}
                  {category.archived && <span className="text-xs font-semibold opacity-70">(arquivada)</span>}
                </button>
              ))}
              {canCreateCategory && (
                <button
                  type="button"
                  aria-label="Nova categoria"
                  aria-haspopup="dialog"
                  onClick={() => setCreatingCategory(true)}
                  className={`${chipClass(false)} pl-1.5`}
                >
                  <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-xl border-2 border-dashed border-line text-text-muted">
                    <PlusIcon width={16} height={16} />
                  </span>
                  {categoryOptions.length === 0 ? "Criar a primeira" : "Nova"}
                </button>
              )}
            </div>
          )}
        </fieldset>

        {!locked && <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-sm font-semibold text-text-muted">Data</legend>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={date === today} onClick={() => setDate(today)} className={chipClass(date === today)}>
              Hoje
            </button>
            <button type="button" aria-pressed={date === yesterday} onClick={() => setDate(yesterday)} className={chipClass(date === yesterday)}>
              Ontem
            </button>
            <label className="flex items-center">
              <span className="sr-only">Outra data</span>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-11 rounded-full border border-line bg-sunken px-4 text-base font-bold text-text outline-none focus:border-accent [color-scheme:light]"
              />
            </label>
          </div>
        </fieldset>}

        {!locked && type === "EXPENSE" && (
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 text-sm font-semibold text-text-muted">Como pagou</legend>
            <div className="flex flex-wrap gap-2">
              {METHODS.map((method) => (
                <button key={method.value} type="button" aria-pressed={paymentMethod === method.value}
                  onClick={() => setPaymentMethod(method.value)} className={chipClass(paymentMethod === method.value)}>
                  {method.label}
                </button>
              ))}
            </div>
            {credit && (activeCards.length === 0 ? (
              <p className="text-sm text-text-soft">
                Você ainda não tem cartão cadastrado.{" "}
                <Link to="/cards" className="font-bold text-link">Cadastrar cartão</Link>
              </p>
            ) : (
              <>
                <div role="group" aria-label="Cartão" className="flex flex-wrap gap-2">
                  {activeCards.map((card) => (
                    <button key={card.id} type="button" aria-pressed={cardId === card.id} onClick={() => setCardId(card.id)}
                      className={chipClass(cardId === card.id)}>
                      {cardLabel(card)}
                    </button>
                  ))}
                </div>
                <label className="flex flex-col gap-2">
                  <span className="text-sm font-semibold text-text-muted">Parcelas</span>
                  <select value={installments} onChange={(e) => setInstallments(Number(e.target.value))}
                    className="h-14 rounded-2xl border border-line bg-sunken px-4 text-base text-text outline-none focus:border-accent">
                    {Array.from({ length: 24 }, (_, index) => index + 1).map((count) => (
                      <option key={count} value={count}>{count === 1 ? "À vista" : `${count}x`}</option>
                    ))}
                  </select>
                  {installments > 1 && cents > 0 && (
                    <span className="text-sm text-text-soft">
                      {installments}x de {formatCents(Math.floor(cents / installments))}
                      {cents % installments !== 0 && ` (a 1ª de ${formatCents(Math.round(firstInstallment(cents / 100, installments) * 100))})`}.
                      Cada parcela entra no orçamento do mês dela.
                    </span>
                  )}
                </label>
              </>
            ))}
          </fieldset>
        )}

        <TextField
          label="Descrição (opcional)"
          maxLength={255}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Ex.: compras da semana"
        />

        {type === "SAVING" && goalOptions.length > 0 && (
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 text-sm font-semibold text-text-muted">Vai para uma meta?</legend>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={goalId === null} onClick={() => setGoalId(null)} className={chipClass(goalId === null)}>
                Nenhuma
              </button>
              {goalOptions.map((goal) => (
                <button
                  key={goal.id}
                  type="button"
                  aria-pressed={goalId === goal.id}
                  onClick={() => setGoalId(goal.id)}
                  className={chipClass(goalId === goal.id)}
                >
                  {goal.name}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {errorMessage && (
          <p role="alert" className="text-sm font-semibold text-danger-strong">
            {errorMessage}
          </p>
        )}

        {fullScreen ? (
          // Preso na base no celular, acima da área segura; no desktop, no fluxo normal.
          <div className="sticky bottom-0 -mx-gutter bg-canvas/95 px-gutter pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur md:static md:mx-0 md:bg-transparent md:p-0">
            <Button type="submit" disabled={!canSubmit} className="w-full">
              <PendingLabel pending={pending} pendingText="Salvando…">{submitLabel}</PendingLabel>
            </Button>
          </div>
        ) : (
          <Button type="submit" disabled={!canSubmit}>
            <PendingLabel pending={pending} pendingText="Salvando…">{submitLabel}</PendingLabel>
          </Button>
        )}

        {footer}
      </form>

      {/* Fora do <form> da transação: um formulário não pode ficar dentro de outro. */}
      {canCreateCategory && (
        <NewCategorySheet
          key={type}
          type={type}
          open={creatingCategory}
          onClose={() => setCreatingCategory(false)}
          onCreated={(category) => setCategoryId(category.id)}
        />
      )}
    </>
  );
}