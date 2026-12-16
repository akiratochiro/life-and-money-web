import { useState, type FormEvent } from "react";
import { useMe, useSaveFinances } from "./homeApi";
import { BottomSheet } from "../../shared/ui/BottomSheet";
import { MoneyField } from "../../shared/ui/MoneyField";
import { PendingLabel } from "../../shared/ui/PendingLabel";
import { todayIso } from "../../shared/lib/dates";
import { toCents } from "../../shared/lib/money";

/**
 * O saldo da conta, informado no próprio Início (decisão 44). É a base do saldo atual: o saldo no começo do dia
 * escolhido, e as transações a partir dele entram por cima. Corrigir troca a base, não lança nada.
 */
export function OpeningBalanceSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <BottomSheet title="Saldo da conta" open={open} onClose={onClose}>
      {open && <LoadedForm onDone={onClose} />}
    </BottomSheet>
  );
}

/** O formulário começa com o saldo do perfil: só monta depois de ele chegar, senão nasceria zerado. */
function LoadedForm({ onDone }: { onDone: () => void }) {
  const me = useMe();
  if (!me.data) return <div className="h-48 motion-safe:animate-pulse rounded-2xl bg-sunken" aria-label="Carregando o saldo" />;
  return <OpeningBalanceForm initial={me.data} onDone={onDone} />;
}

type Me = NonNullable<ReturnType<typeof useMe>["data"]>;

function OpeningBalanceForm({ initial, onDone }: { initial: Me; onDone: () => void }) {
  const save = useSaveFinances();
  const [cents, setCents] = useState(initial.openingBalance != null ? Math.abs(toCents(initial.openingBalance)) : 0);
  const [negative, setNegative] = useState((initial.openingBalance ?? 0) < 0);
  // Sem saldo ainda, o padrão é hoje: o saldo que o app do banco mostra agora.
  const [date, setDate] = useState(initial.openingBalanceDate ?? todayIso());

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate({ openingBalance: (negative ? -cents : cents) / 100, openingBalanceDate: date }, { onSuccess: onDone });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
      <MoneyField label="Saldo da conta" cents={cents} onChange={setCents}
        hint="O saldo no começo do dia abaixo, como está no app do banco. As transações a partir dessa data entram por cima." />
      <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
        <input type="checkbox" checked={negative} onChange={(e) => setNegative(e.target.checked)} className="h-5 w-5" />
        O saldo está negativo (cheque especial)
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-text-muted">Saldo no começo do dia</span>
        <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)}
          className="h-14 rounded-2xl border border-line bg-sunken px-4 text-base text-text outline-none focus:border-accent [color-scheme:light]" />
      </label>
      {save.error && <p role="alert" className="text-sm font-semibold text-danger-strong">{save.error.message}</p>}
      <button type="submit" disabled={!date || save.isPending}
        className="h-14 rounded-full bg-accent font-bold text-on-accent shadow-clay-accent transition active:scale-95 disabled:opacity-60">
        <PendingLabel pending={save.isPending} pendingText="Salvando…">Salvar saldo</PendingLabel>
      </button>
    </form>
  );
}
