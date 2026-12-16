import { useState, type FormEvent } from "react";
import type { Card, CardInput } from "./cardsApi";
import { ApiError } from "../../shared/api/problem";
import { MoneyField } from "../../shared/ui/MoneyField";
import { TextField } from "../../shared/ui/TextField";
import { PendingLabel } from "../../shared/ui/PendingLabel";
import { toCents } from "../../shared/lib/money";

const field = "h-14 rounded-2xl border border-line bg-sunken px-4 text-base text-text outline-none focus:border-accent";
const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

/** Cadastro e edição do cartão: os 4 últimos dígitos, físico ou virtual, fechamento, vencimento e limite. */
export function CardForm({ initial, submitLabel, pending, error, onSubmit, onCancel }: {
  initial?: Card; submitLabel: string; pending: boolean; error: Error | null;
  onSubmit: (input: CardInput) => void; onCancel: () => void;
}) {
  const [nickname, setNickname] = useState(initial?.nickname ?? "");
  const [lastDigits, setLastDigits] = useState(initial?.lastDigits ?? "");
  const [kind, setKind] = useState<CardInput["kind"]>(initial?.kind ?? "PHYSICAL");
  const [closingDay, setClosingDay] = useState(initial?.closingDay ?? 1);
  const [dueDay, setDueDay] = useState(initial?.dueDay ?? 10);
  const [limit, setLimit] = useState(initial ? toCents(initial.limit) : 0);
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit({ nickname: nickname.trim() || undefined, lastDigits, kind, closingDay, dueDay, limit: limit / 100 });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
      <TextField label="Apelido (opcional)" maxLength={40} value={nickname} onChange={(e) => setNickname(e.target.value)}
        placeholder="Ex.: Roxinho" />
      <TextField label="4 últimos dígitos" inputMode="numeric" autoComplete="off" maxLength={4} required value={lastDigits}
        onChange={(e) => setLastDigits(e.target.value.replace(/\D/g, "").slice(0, 4))} error={fieldErrors.lastDigits} />
      <div role="group" aria-label="Tipo de cartão" className="grid grid-cols-2 gap-1 rounded-full bg-sunken p-1">
        {([["PHYSICAL", "Físico"], ["VIRTUAL", "Virtual"]] as const).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}
            className={`flex h-11 items-center justify-center rounded-full text-sm font-bold ${
              kind === value ? "bg-surface text-text shadow-clay-sm" : "text-text-muted"
            }`}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-text-muted">Fecha no dia</span>
          <select value={closingDay} onChange={(e) => setClosingDay(Number(e.target.value))} className={field}>
            {DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-text-muted">Vence no dia</span>
          <select value={dueDay} onChange={(e) => setDueDay(Number(e.target.value))} className={field}>
            {DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
          </select>
        </label>
      </div>
      <MoneyField label="Limite total" cents={limit} onChange={setLimit} error={fieldErrors.limit}
        hint="O disponível é calculado: limite menos as parcelas ainda não pagas." />
      {error && Object.keys(fieldErrors).length === 0 && (
        <p role="alert" className="text-sm font-semibold text-danger-strong">{error.message}</p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={lastDigits.length !== 4 || limit <= 0 || pending}
          className="h-12 flex-1 rounded-full bg-accent font-bold text-on-accent shadow-clay-accent transition active:scale-95 disabled:opacity-60">
          <PendingLabel pending={pending} pendingText="Salvando…">{submitLabel}</PendingLabel>
        </button>
        <button type="button" onClick={onCancel} className="h-12 flex-1 rounded-full bg-sunken font-bold text-text transition active:scale-95">
          Cancelar
        </button>
      </div>
    </form>
  );
}
