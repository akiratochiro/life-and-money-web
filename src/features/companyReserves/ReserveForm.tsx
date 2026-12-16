import { useState, type FormEvent } from "react";
import type { ReserveInput } from "./reservesApi";
import { AmountInput } from "../../shared/ui/AmountInput";
import { TextField } from "../../shared/ui/TextField";
import { PendingLabel } from "../../shared/ui/PendingLabel";

type Props = {
  initial?: { name: string; cents: number; deadline?: string };
  submitLabel: string;
  pending: boolean;
  error: Error | null;
  onSubmit: (input: ReserveInput) => void;
  onCancel: () => void;
};

/** Como a meta pessoal, mas o prazo é opcional: uma reserva para o 13º não precisa de data. */
export function ReserveForm({ initial, submitLabel, pending, error, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [cents, setCents] = useState(initial?.cents ?? 0);
  const [deadline, setDeadline] = useState(initial?.deadline ?? "");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit({ name: name.trim(), targetAmount: cents / 100, deadline: deadline || undefined });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 rounded-2xl bg-sunken p-4">
      <TextField label="Nome da reserva" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)}
        placeholder="Ex.: Aquisição de equipamento" />
      <AmountInput label="Quanto juntar" cents={cents} onChange={setCents} />
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-text-muted">Até quando (opcional)</span>
        <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)}
          className="h-14 rounded-2xl border border-line bg-canvas px-4 text-base text-text outline-none focus:border-accent [color-scheme:light]" />
      </label>
      {error && <p role="alert" className="text-sm font-semibold text-danger-strong">{error.message}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={!name.trim() || cents <= 0 || pending}
          className="h-12 flex-1 rounded-full bg-accent font-bold text-on-accent shadow-clay-accent transition active:scale-95 disabled:opacity-60">
          <PendingLabel pending={pending} pendingText="Salvando…">{submitLabel}</PendingLabel>
        </button>
        <button type="button" onClick={onCancel} className="h-12 flex-1 rounded-full bg-surface font-bold text-text transition active:scale-95">
          Cancelar
        </button>
      </div>
    </form>
  );
}
