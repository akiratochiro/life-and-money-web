import { useState, type FormEvent } from "react";
import { useDeleteReserveMovement, useMoveReserve, useReserveMovements, type Reserve, type ReserveMovementInput } from "./reservesApi";
import { BottomSheet } from "../../shared/ui/BottomSheet";
import { MoneyField } from "../../shared/ui/MoneyField";
import { PendingLabel } from "../../shared/ui/PendingLabel";
import { formatDate, todayIso } from "../../shared/lib/dates";
import { formatCents, toCents } from "../../shared/lib/money";

const money = (value: number) => formatCents(toCents(value));
const field = "h-14 rounded-2xl border border-line bg-sunken px-4 text-base text-text outline-none focus:border-accent [color-scheme:light]";

type Kind = ReserveMovementInput["kind"];

/** Guardar ou resgatar, e o histórico de movimentos da reserva, com desfazer. */
export function ReserveSheet({ companyId, reserve, initialKind, readOnly, onClose }: {
  companyId: number; reserve: Reserve; initialKind: Kind; readOnly: boolean; onClose: () => void;
}) {
  const [kind, setKind] = useState<Kind>(initialKind);
  const [cents, setCents] = useState(0);
  const [date, setDate] = useState(todayIso());
  const move = useMoveReserve(companyId);
  const undo = useDeleteReserveMovement(companyId);
  const movements = useReserveMovements(companyId, reserve.id);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    move.mutate({ reserveId: reserve.id, body: { kind, amount: cents / 100, date } }, { onSuccess: () => setCents(0) });
  }

  return (
    <BottomSheet title={reserve.name} open onClose={onClose}>
      <div className="flex flex-col gap-5 pt-2">
        <p className="text-sm text-text-soft">
          Guardado: <strong className="text-text tabular-nums">{money(reserve.saved)}</strong> de {money(reserve.targetAmount)}.
          O valor continua no caixa da empresa, mas sai do disponível.
        </p>

        {!readOnly && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div role="group" aria-label="Movimento" className="grid grid-cols-2 gap-1 rounded-full bg-sunken p-1">
              {([["DEPOSIT", "Guardar"], ["WITHDRAWAL", "Resgatar"]] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}
                  className={`flex h-11 items-center justify-center rounded-full text-sm font-bold ${
                    kind === value ? "bg-surface text-text shadow-clay-sm" : "text-text-muted"
                  }`}>
                  {label}
                </button>
              ))}
            </div>
            <MoneyField label="Valor" cents={cents} onChange={setCents}
              hint={kind === "WITHDRAWAL" ? "Resgatou para comprar? Lance a compra em Despesas: é ela que sai do saldo." : undefined} />
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-text-muted">Data</span>
              <input type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} className={field} />
            </label>
            {move.error && <p role="alert" className="text-sm font-semibold text-danger-strong">{move.error.message}</p>}
            <button type="submit" disabled={cents <= 0 || !date || move.isPending}
              className="h-14 rounded-full bg-accent font-bold text-on-accent shadow-clay-accent transition active:scale-95 disabled:opacity-60">
              <PendingLabel pending={move.isPending} pendingText="Salvando…">{kind === "DEPOSIT" ? "Guardar" : "Resgatar"}</PendingLabel>
            </button>
          </form>
        )}

        <section aria-label="Movimentos" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-text-muted">Movimentos</h3>
          {undo.error && <p role="alert" className="text-sm font-semibold text-danger-strong">{undo.error.message}</p>}
          {movements.data?.length === 0 && <p className="text-sm text-text-soft">Nenhum movimento ainda.</p>}
          <ul className="flex flex-col">
            {movements.data?.map((movement) => (
              <li key={movement.id} className="flex min-h-12 items-center gap-3 border-b border-line last:border-b-0">
                <span className="flex flex-1 flex-col">
                  <span className="text-sm font-semibold">{movement.kind === "DEPOSIT" ? "Guardado" : "Resgatado"}</span>
                  <span className="text-xs text-text-muted">{formatDate(movement.date)}</span>
                </span>
                <span className={`font-semibold tabular-nums ${movement.kind === "DEPOSIT" ? "text-saving-strong" : "text-text"}`}>
                  {movement.kind === "DEPOSIT" ? "+" : "−"}{" "}{money(movement.amount)}
                </span>
                {!readOnly && (
                  <button type="button" disabled={undo.isPending} aria-label={`Desfazer movimento de ${formatDate(movement.date)}`}
                    onClick={() => undo.mutate({ reserveId: reserve.id, movementId: movement.id })}
                    className="flex min-h-11 items-center px-2 text-sm font-bold text-text-muted disabled:opacity-60">
                    Desfazer
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </BottomSheet>
  );
}
