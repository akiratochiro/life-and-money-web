import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { Category } from "../categories/categoriesApi";
import { TransactionForm } from "./TransactionForm";
import { useDeleteTransaction, useUpdateTransaction, type Transaction } from "./transactionsApi";
import { useDeleteWithdrawal } from "../withdrawals/withdrawalsApi";
import { useInvalidate } from "../../shared/api/invalidation";
import { toCents } from "../../shared/lib/money";
import { CloseIcon } from "../../shared/ui/icons";
import { useCards } from "../cards/cardsApi";
import { paymentLabel } from "./paymentLabel";

type Props = {
  transaction: Transaction;
  category: Category | undefined;
  onClose: () => void;
};

export function EditTransactionDialog({ transaction, category, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const updateTransaction = useUpdateTransaction();
  const deleteTransaction = useDeleteTransaction();
  const origin = transaction.origin;
  // Excluir as duas é a exclusão da retirada com deletePersonal (a origem é a dona do lançamento).
  const deleteWithdrawal = useDeleteWithdrawal(origin?.companyId ?? 0);
  const invalidate = useInvalidate();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const cards = useCards();
  // A parcela do crédito: valor, data e parcelas só mudam excluindo a compra e lançando de novo (decisão 42).
  const installment = transaction.paymentMethod === "CREDIT";

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  const close = () => dialogRef.current?.close();
  const id = transaction.id;

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="edit-transaction-title"
      className="m-auto max-h-[90dvh] w-[min(100%-1.5rem,32rem)] overflow-y-auto rounded-hero bg-canvas p-6 text-text shadow-card backdrop:bg-backdrop backdrop:backdrop-blur-sm"
    >
      <header className="mb-6 flex items-center justify-between">
        <h2 id="edit-transaction-title" className="font-display text-lg font-semibold">
          Editar transação
        </h2>
        <button
          type="button"
          onClick={close}
          aria-label="Fechar"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-surface transition active:scale-95"
        >
          <CloseIcon />
        </button>
      </header>

      <TransactionForm
        initial={{
          type: category?.type ?? "EXPENSE",
          cents: toCents(transaction.amount),
          categoryId: transaction.categoryId,
          date: transaction.transactionDate,
          description: transaction.description ?? "",
          goalId: transaction.goalId ?? null,
          paymentMethod: transaction.paymentMethod,
          cardId: transaction.cardId ?? null,
          installments: transaction.installmentCount ?? 1,
        }}
        submitLabel="Salvar alterações"
        locked={installment ? (
          <>
            {paymentLabel(transaction, cards.data)}. A categoria e a descrição valem para todas as parcelas; para mudar
            valor, data ou parcelas, apague a compra e lance de novo.
          </>
        ) : origin && (
          <>
            Vem de {origin.label}. O valor e a data mudam na retirada
            {origin.editable ? (
              <>
                {", "}
                <Link to={`/companies/${origin.companyId}/withdrawals`} className="font-bold text-link">na página da empresa</Link>.
              </>
            ) : " (a empresa está arquivada)."}
          </>
        )}
        // Otimista: o diálogo fecha na hora e o extrato já mostra a mudança. Um erro desfaz a
        // mudança e aparece como aviso (useUpdateTransaction, useDeleteTransaction).
        pending={false}
        error={null}
        onSubmit={(input) => {
          updateTransaction.mutate({ id, body: input });
          close();
        }}
        footer={
          confirmingDelete ? (
            <div className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
              <p className="text-sm text-text-soft">
                {origin?.editable
                  ? `Este lançamento vem de ${origin.label}. Apagar também a retirada na empresa?`
                  : installment && (transaction.installmentCount ?? 1) > 1
                    ? `Apagar a compra inteira? As ${transaction.installmentCount} parcelas saem das faturas.`
                    : "Apagar esta transação? Isso não pode ser desfeito."}
              </p>
              {origin?.editable && (
                <button
                  type="button"
                  onClick={() => {
                    deleteWithdrawal.mutate(origin.withdrawalId);
                    close();
                  }}
                  className="h-11 rounded-full bg-danger-strong font-bold text-on-accent transition active:scale-95"
                >
                  Apagar as duas
                </button>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    // Só o lançamento: a retirada fica e perde a ligação, então a empresa recarrega também.
                    deleteTransaction.mutate(id, { onSuccess: () => origin && invalidate("withdrawal") });
                    close();
                  }}
                  className="h-11 flex-1 rounded-full bg-danger-strong font-bold text-on-accent transition active:scale-95"
                >
                  {origin?.editable ? "Só o lançamento" : "Apagar"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="h-11 flex-1 rounded-full bg-sunken font-bold text-text transition active:scale-95"
                >
                  Voltar
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="h-11 self-center px-4 text-sm font-bold text-danger-strong"
            >
              Apagar transação
            </button>
          )
        }
      />
    </dialog>
  );
}