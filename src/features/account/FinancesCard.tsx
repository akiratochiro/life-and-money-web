import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useMe } from "../home/homeApi";
import { api } from "../../shared/api/client";
import { ApiError, unwrap } from "../../shared/api/problem";
import { useInvalidate } from "../../shared/api/invalidation";
import { Card } from "../../shared/ui/Card";
import { MoneyField } from "../../shared/ui/MoneyField";
import { PendingLabel } from "../../shared/ui/PendingLabel";
import { formatDate, todayIso } from "../../shared/lib/dates";
import { formatCents, signedCents, toCents } from "../../shared/lib/money";

const field = "h-14 rounded-2xl border border-line bg-sunken px-4 text-base text-text outline-none focus:border-accent [color-scheme:light]";

/**
 * Dia do salário e saldo inicial (decisão 41). O saldo inicial é a base do saldo atual do Início, como
 * o da empresa; o dia do salário fecha o ciclo das contas que saem do disponível.
 */
export function FinancesCard() {
  const me = useMe();
  const [editing, setEditing] = useState(false);
  const data = me.data;

  if (!data) return <div className="h-28 motion-safe:animate-pulse rounded-card bg-sunken" />;

  const configured = data.salaryDay != null || data.openingBalance != null;
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-base font-semibold">Salário e saldo</h2>
      {editing ? (
        <FinancesForm initial={data} onDone={() => setEditing(false)} />
      ) : (
        <>
          {configured ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-text-muted">Dia do salário</dt>
              <dd className="font-semibold">{data.salaryDay != null ? `Todo dia ${data.salaryDay}` : "Não informado"}</dd>
              <dt className="text-text-muted">Saldo inicial</dt>
              <dd className="font-semibold tabular-nums">
                {data.openingBalance != null && data.openingBalanceDate
                  ? `${data.openingBalance < 0 ? signedCents(toCents(data.openingBalance)) : formatCents(toCents(data.openingBalance))} em ${formatDate(data.openingBalanceDate)}`
                  : "Não informado"}
              </dd>
            </dl>
          ) : (
            <p className="text-sm leading-relaxed text-text-soft">
              Informe o dia em que o salário cai e o saldo da sua conta para o Início mostrar quanto você pode gastar até o
              próximo salário.
            </p>
          )}
          <button type="button" onClick={() => setEditing(true)} className="-my-2 flex min-h-11 min-w-11 items-center self-start text-sm font-bold text-link">
            {configured ? "Editar" : "Informar salário e saldo"}
          </button>
        </>
      )}
    </Card>
  );
}

type Me = NonNullable<ReturnType<typeof useMe>["data"]>;

function FinancesForm({ initial, onDone }: { initial: Me; onDone: () => void }) {
  const invalidate = useInvalidate();
  const [salaryDay, setSalaryDay] = useState(initial.salaryDay ? String(initial.salaryDay) : "");
  const [cents, setCents] = useState(initial.openingBalance != null ? Math.abs(toCents(initial.openingBalance)) : 0);
  const [negative, setNegative] = useState((initial.openingBalance ?? 0) < 0);
  const [date, setDate] = useState(initial.openingBalanceDate ?? todayIso());
  const [withBalance, setWithBalance] = useState(initial.openingBalance != null || initial.salaryDay == null);
  const save = useMutation({
    mutationFn: () =>
      unwrap(api.PUT("/users/me/finances", {
        body: {
          salaryDay: salaryDay ? Number(salaryDay) : undefined,
          openingBalance: withBalance ? (negative ? -cents : cents) / 100 : undefined,
          openingBalanceDate: withBalance ? date : undefined,
        },
      })),
    onSuccess: () => {
      invalidate("finances");
      onDone();
    },
  });
  const fieldErrors = save.error instanceof ApiError ? save.error.fieldErrors : {};

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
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
      <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
        <input type="checkbox" checked={withBalance} onChange={(e) => setWithBalance(e.target.checked)} className="h-5 w-5" />
        Informar o saldo da conta
      </label>
      {withBalance && (
        <>
          <MoneyField label="Saldo da conta" cents={cents} onChange={setCents}
            hint="O saldo no começo do dia abaixo. Transações a partir dessa data entram no saldo atual." />
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
            <input type="checkbox" checked={negative} onChange={(e) => setNegative(e.target.checked)} className="h-5 w-5" />
            O saldo está negativo (cheque especial)
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-text-muted">Data do saldo</span>
            <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} className={field} />
          </label>
        </>
      )}
      {save.error && Object.keys(fieldErrors).length === 0 && (
        <p role="alert" className="text-sm font-semibold text-danger-strong">{save.error.message}</p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={save.isPending || (withBalance && !date)}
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
