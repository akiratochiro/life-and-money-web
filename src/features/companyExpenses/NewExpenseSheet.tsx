import { useAttachReceipt, useCreateOneOff, useCreateRecurring, type ExpenseCategory } from "./companyExpensesApi";
import { OneOffForm } from "./OneOffForm";
import { RecurringForm } from "./RecurringForm";
import { BottomSheet } from "../../shared/ui/BottomSheet";
import { useToast } from "../../shared/toast/toastContext";

type Props = { companyId: number; categories: ExpenseCategory[]; fixed: boolean; onClose: () => void };

/**
 * Nova despesa, avulsa ou fixa: cada aba abre o seu tipo (decisão 40). O comprovante sobe depois de a despesa ser salva (dois pedidos): se
 * o arquivo falhar, a despesa fica salva e o aviso diz que o comprovante não subiu.
 */
export function NewExpenseSheet({ companyId, categories, fixed, onClose }: Props) {
  const mode = fixed ? "RECURRING" : "ONE_OFF";
  const createOneOff = useCreateOneOff(companyId);
  const createRecurring = useCreateRecurring(companyId);
  const attachReceipt = useAttachReceipt(companyId);
  const toast = useToast();

  return (
    <BottomSheet title={fixed ? "Nova despesa fixa" : "Nova despesa"} open onClose={onClose}>
      {mode === "ONE_OFF" ? (
        <OneOffForm
          categories={categories}
          withReceipt
          pending={createOneOff.isPending || attachReceipt.isPending}
          error={createOneOff.error}
          submitLabel="Salvar despesa"
          onSubmit={async (expense, receipt) => {
            const created = await createOneOff.mutateAsync(expense).catch(() => undefined);
            if (!created) return;
            if (receipt) {
              await attachReceipt.mutateAsync({ expenseId: created.id, file: receipt }).catch((error: Error) =>
                toast.show(`A despesa foi salva, mas o comprovante não subiu. ${error.message}`, "error"),
              );
            }
            onClose();
          }}
        />
      ) : (
        <RecurringForm
          categories={categories}
          pending={createRecurring.isPending}
          error={createRecurring.error}
          submitLabel="Salvar despesa fixa"
          onSubmit={(expense) => createRecurring.mutate(expense, { onSuccess: onClose })}
        />
      )}
    </BottomSheet>
  );
}
