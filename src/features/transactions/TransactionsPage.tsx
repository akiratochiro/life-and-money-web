import { useState } from "react";
import { Link } from "react-router";
import {
  useCategories,
  type Category,
  type CategoryType,
} from "../categories/categoriesApi";
import { transactionsQuery, useTransactions, type Transaction } from "./transactionsApi";
import { EditTransactionDialog } from "./EditTransactionDialog";
import { paymentLabel } from "./paymentLabel";
import { useCards } from "../cards/cardsApi";
import { MonthSwitcher } from "../../shared/ui/MonthSwitcher";
import { Money } from "../../shared/ui/Money";
import { currentMonth, dayLabel, monthLabel } from "../../shared/lib/dates";
import { toCents } from "../../shared/lib/money";
import { TransactionListSkeleton } from "./TransactionListSkeleton";
import { usePrefetchAdjacentMonths } from "../../shared/api/usePrefetchAdjacentMonths";
import { AnimatePresence, m } from "motion/react";
import { listItem } from "../../shared/ui/motion";
import { EmptyState } from "../../shared/ui/EmptyState";
import { CategoryTile } from "../categories/CategoryGlyph";
import { MonthSwipe } from "../../shared/gestures/MonthSwipe";
import { PullToRefresh } from "../../shared/gestures/PullToRefresh";

const TYPE_STYLE: Record<
  CategoryType,
  { amount: string; sign: string }
> = {
  INCOME: {
    amount: "text-income-strong",
    sign: "+ ",
  },
  EXPENSE: {
    amount: "text-text",
    sign: "− ",
  },
  SAVING: {
    amount: "text-saving-strong",
    sign: "",
  },
};

function groupByDate(transactions: Transaction[]) {
  const groups: { date: string; items: Transaction[] }[] = [];
  for (const transaction of transactions) {
    const date = transaction.transactionDate;
    const last = groups.at(-1);
    if (last && last.date === date) {
      last.items.push(transaction);
    } else {
      groups.push({ date, items: [transaction] });
    }
  }
  return groups;
}

export function TransactionsPage() {
  const [month, setMonth] = useState(currentMonth());
  const [editing, setEditing] = useState<Transaction | null>(null);
  const transactions = useTransactions(month);
  const cards = useCards();
  usePrefetchAdjacentMonths(month, transactionsQuery);
  const categories = useCategories(true);

  const categoryById = new Map<number, Category>(
    (categories.data ?? []).map((category) => [category.id, category]),
  );
  const list = transactions.data ?? [];

  const totals: Record<CategoryType, number> = {
    INCOME: 0,
    EXPENSE: 0,
    SAVING: 0,
  };
  for (const transaction of list) {
    const type = categoryById.get(transaction.categoryId)?.type;
    if (type) {
      totals[type] += toCents(transaction.amount);
    }
  }

  return (
    <PullToRefresh>
      <div className="flex flex-col gap-6">
        <header className="flex items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-semibold">Extrato</h1>
          <Link
            to="/categories"
            className="flex h-11 items-center px-2 text-sm font-bold text-link"
          >
            Categorias
          </Link>
        </header>
        <MonthSwitcher month={month} onChange={setMonth} />
        <MonthSwipe month={month} onChange={setMonth}>
          <div className="flex flex-col gap-6">

            <dl className="grid grid-cols-3 gap-2 rounded-card bg-surface p-5">
              <Total label="Entrou" cents={totals.INCOME} className="text-income-strong" />
              <Total label="Saiu" cents={totals.EXPENSE} className="text-expense-strong" />
              <Total
                label="Guardou"
                cents={totals.SAVING}
                className="text-saving-strong"
              />
            </dl>

            {transactions.isPending || categories.isPending ? (
              <TransactionListSkeleton />
            ) : list.length === 0 ? (
              <EmptyState
                action={
                  <Link to="/transactions/new" className="-my-2 flex min-h-11 items-center text-sm font-bold text-link">
                    Lançar uma transação
                  </Link>
                }
              >
                Nenhuma transação em {monthLabel(month).toLowerCase()}.
              </EmptyState>
            ) : (
              <div className="flex flex-col gap-5">
                {groupByDate(list).map((group) => (
                  <section key={group.date} className="flex flex-col gap-1">
                    <h2 className="px-3 pb-1 text-xs font-bold uppercase tracking-wide text-text-muted">
                      {dayLabel(group.date)}
                    </h2>
                    <AnimatePresence initial={false}>
                      {group.items.map((transaction) => {
                        const category = categoryById.get(transaction.categoryId);
                        const style = TYPE_STYLE[category?.type ?? "EXPENSE"];
                        const payment = paymentLabel(transaction, cards.data);
                        return (
                          <m.button
                            {...listItem}
                            key={transaction.id}
                            type="button"
                            onClick={() => setEditing(transaction)}
                            className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-surface active:scale-[0.99]"
                          >
                            {category ? (
                              <CategoryTile color={category.color} icon={category.icon} />
                            ) : (
                              <span className="h-10 w-10 shrink-0 rounded-2xl bg-sunken" />
                            )}
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="truncate font-bold">
                                {category?.name ?? "Categoria"}
                              </span>
                              {transaction.description && (
                                <span className="truncate text-sm text-text-muted">
                                  {transaction.description}
                                </span>
                              )}
                              {payment && <span className="truncate text-xs font-semibold text-text-muted">{payment}</span>}
                            </span>
                            <span className={`shrink-0 font-bold ${style.amount}`}>
                              {style.sign}
                              <Money value={transaction.amount} />
                            </span>
                          </m.button>
                        );
                      })}
                    </AnimatePresence>
                  </section>
                ))}
              </div>
            )}

          </div>
        </MonthSwipe>

        {editing && (
          <EditTransactionDialog
            key={editing.id}
            transaction={editing}
            category={categoryById.get(editing.categoryId)}
            onClose={() => setEditing(null)}
          />
        )}
      </div>
    </PullToRefresh>
  );
}

function Total({
  label,
  cents,
  className,
}: {
  label: string;
  cents: number;
  className: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs font-semibold text-text-muted">{label}</dt>
      <dd className={`m-0 text-[15px] font-bold ${className}`}>
        <Money value={cents / 100} />
      </dd>
    </div>
  );
}
