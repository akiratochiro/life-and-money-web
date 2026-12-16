import { useState, type FormEvent } from "react";
import { useMe, useSaveFinances } from "../home/homeApi";
import { ApiError } from "../../shared/api/problem";
import { Card } from "../../shared/ui/Card";
import { PendingLabel } from "../../shared/ui/PendingLabel";

const field = "h-14 rounded-2xl border border-line bg-sunken px-4 text-base text-text outline-none focus:border-accent";

/**
 * O dia do salário (decisões 41 e 44): fecha o ciclo das contas que saem do disponível do Início. O saldo da conta
 * não mora aqui: é informado e corrigido no próprio card do Início, onde ele aparece.
 */
export function FinancesCard() {
  const me = useMe();
  const [editing, setEditing] = useState(false);
  const data = me.data;

  if (!data) return <div className="h-28 motion-safe:animate-pulse rounded-card bg-sunken" />;

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-base font-semibold">Salário</h2>
      {editing ? (
        <SalaryForm initial={data.salaryDay ?? undefined} onDone={() => setEditing(false)} />
      ) : (
        <>
          {data.salaryDay != null ? (
            <p className="text-sm"><span className="text-text-muted">Dia do salário: </span><strong>todo dia {data.salaryDay}</strong></p>
          ) : (
            <p className="text-sm leading-relaxed text-text-soft">
              Informe o dia em que o salário cai: o Início desconta as contas que vencem até o próximo salário.
            </p>
          )}
          <button type="button" onClick={() => setEditing(true)} className="-my-2 flex min-h-11 min-w-11 items-center self-start text-sm font-bold text-link">
            {data.salaryDay != null ? "Editar" : "Informar o dia do salário"}
          </button>
        </>
      )}
    </Card>
  );
}

function SalaryForm({ initial, onDone }: { initial?: number; onDone: () => void }) {
  const save = useSaveFinances();
  const [salaryDay, setSalaryDay] = useState(initial ? String(initial) : "");
  const fieldErrors = save.error instanceof ApiError ? save.error.fieldErrors : {};

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate({ salaryDay: salaryDay ? Number(salaryDay) : undefined }, { onSuccess: onDone });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-text-muted">Dia do salário</span>
        <select value={salaryDay} onChange={(e) => setSalaryDay(e.target.value)} className={field}>
          <option value="">Não informar</option>
          {Array.from({ length: 31 }, (_, index) => index + 1).map((day) => (
            <option key={day} value={day}>Dia {day}</option>
          ))}
        </select>
        {fieldErrors.salaryDay && <span className="text-sm font-semibold text-danger-strong">{fieldErrors.salaryDay}</span>}
      </label>
      {save.error && Object.keys(fieldErrors).length === 0 && (
        <p role="alert" className="text-sm font-semibold text-danger-strong">{save.error.message}</p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={save.isPending}
          className="h-12 flex-1 rounded-full bg-accent font-bold text-on-accent shadow-clay-accent transition active:scale-95 disabled:opacity-60">
          <PendingLabel pending={save.isPending} pendingText="Salvando…">Salvar</PendingLabel>
        </button>
        <button type="button" onClick={onDone} className="h-12 flex-1 rounded-full bg-sunken font-bold text-text transition active:scale-95">
          Cancelar
        </button>
      </div>
    </form>
  );
}
