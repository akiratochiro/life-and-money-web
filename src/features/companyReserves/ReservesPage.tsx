import { useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { useCreateReserve, useDeleteReserve, useReserves, useUpdateReserve, type Reserve } from "./reservesApi";
import { ReserveForm } from "./ReserveForm";
import { ReserveSheet } from "./ReserveSheet";
import { useCompanyContext } from "../company/companyContext";
import { Badge, type BadgeTone } from "../../shared/ui/Badge";
import { EmptyState } from "../../shared/ui/EmptyState";
import { PendingLabel } from "../../shared/ui/PendingLabel";
import { Ring } from "../../shared/ui/Ring";
import { PlusIcon } from "../../shared/ui/icons";
import { listItem } from "../../shared/ui/motion";
import { formatDate } from "../../shared/lib/dates";
import { formatCents, toCents } from "../../shared/lib/money";

const money = (value: number) => formatCents(toCents(value));

const STATUS: Record<Reserve["status"], { label: string; tone: BadgeTone; ring: string }> = {
  IN_PROGRESS: { label: "Juntando", tone: "saving", ring: "var(--color-saving)" },
  OVERDUE: { label: "Prazo passou", tone: "danger", ring: "var(--color-danger)" },
  REACHED: { label: "Completa", tone: "income", ring: "var(--color-income)" },
};

/**
 * A aba Minhas reservas (decisão 40): o molde das Metas pessoais para a empresa. O dinheiro guardado
 * continua no caixa e sai só do disponível; a compra em si é uma despesa avulsa.
 */
export function ReservesPage() {
  const company = useCompanyContext();
  const reserves = useReserves(company.id);
  const create = useCreateReserve(company.id);
  const [creating, setCreating] = useState(false);
  const list = reserves.data ?? [];
  const total = list.reduce((sum, reserve) => sum + toCents(reserve.saved), 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-soft">
          Reservado: <strong className="text-text tabular-nums">{formatCents(total)}</strong>, fora do disponível do caixa.
        </p>
        {!company.archived && !creating && (
          <button type="button" onClick={() => setCreating(true)}
            className="flex h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-bold text-text shadow-clay-sm transition active:scale-95">
            <PlusIcon width={18} height={18} />
            Nova reserva
          </button>
        )}
      </div>

      {creating && (
        <ReserveForm submitLabel="Criar reserva" pending={create.isPending} error={create.error}
          onSubmit={(body) => create.mutate(body, { onSuccess: () => setCreating(false) })} onCancel={() => setCreating(false)} />
      )}

      {reserves.isPending ? (
        <div className="h-32 motion-safe:animate-pulse rounded-card bg-sunken" />
      ) : list.length === 0 && !creating ? (
        <EmptyState action={!company.archived && (
          <button type="button" onClick={() => setCreating(true)} className="-my-2 flex min-h-11 items-center text-sm font-bold text-link">
            Criar a primeira reserva
          </button>
        )}>
          Separe dinheiro para uma compra grande, como um equipamento, sem confundir com o que pode ser gasto.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-3">
          <AnimatePresence initial={false}>
            {list.map((reserve) => (
              <m.div key={reserve.id} {...listItem}>
                <ReserveCard companyId={company.id} reserve={reserve} readOnly={company.archived} />
              </m.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

function ReserveCard({ companyId, reserve, readOnly }: { companyId: number; reserve: Reserve; readOnly: boolean }) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [sheet, setSheet] = useState<"DEPOSIT" | "WITHDRAWAL">();
  const update = useUpdateReserve(companyId);
  const remove = useDeleteReserve(companyId);
  const style = STATUS[reserve.status];
  const progress = reserve.targetAmount > 0 ? (reserve.saved / reserve.targetAmount) * 100 : 0;

  if (mode === "edit") {
    return (
      <ReserveForm initial={{ name: reserve.name, cents: toCents(reserve.targetAmount), deadline: reserve.deadline }}
        submitLabel="Salvar alterações" pending={update.isPending} error={update.error}
        onSubmit={(body) => update.mutate({ reserveId: reserve.id, body }, { onSuccess: () => setMode("view") })}
        onCancel={() => setMode("view")} />
    );
  }

  return (
    <article className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card">
      <button type="button" onClick={() => setSheet("DEPOSIT")} className="flex items-center gap-4 text-left">
        <Ring percent={progress} color={style.ring} />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate font-bold">{reserve.name}</span>
            <Badge tone={style.tone}>{style.label}</Badge>
          </span>
          <span className="text-sm text-text-soft">
            {money(reserve.saved)} de {money(reserve.targetAmount)}
          </span>
          {reserve.deadline && <span className="text-xs font-semibold text-text-muted">até {formatDate(reserve.deadline)}</span>}
        </span>
      </button>

      {reserve.status === "IN_PROGRESS" && reserve.monthlyNeeded != null && (
        <div className="flex items-center justify-between rounded-2xl bg-sunken px-4 py-3">
          <span className="text-sm text-text-soft">Guarde por mês</span>
          <span className="font-extrabold tabular-nums text-link">{money(reserve.monthlyNeeded)}</span>
        </div>
      )}

      {readOnly ? null : mode === "delete" ? (
        <div className="flex flex-col gap-3 rounded-2xl bg-sunken p-4">
          <p className="text-sm leading-snug text-text-soft">
            Excluir a reserva <strong className="text-text">{reserve.name}</strong>?
            {reserve.saved > 0 && <> Os {money(reserve.saved)} guardados voltam para o disponível do caixa.</>}
          </p>
          {remove.error && <p role="alert" className="text-sm font-semibold text-danger-strong">{remove.error.message}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(reserve.id)}
              className="h-11 flex-1 rounded-full bg-danger-strong font-bold text-on-accent transition active:scale-95 disabled:opacity-60">
              <PendingLabel pending={remove.isPending} pendingText="Excluindo…">Excluir reserva</PendingLabel>
            </button>
            <button type="button" onClick={() => setMode("view")} className="h-11 flex-1 rounded-full bg-surface font-bold text-text transition active:scale-95">
              Voltar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1">
          <button type="button" onClick={() => setSheet("DEPOSIT")}
            className="flex h-11 items-center rounded-full bg-accent px-5 text-sm font-bold text-on-accent shadow-clay-accent transition active:scale-95">
            Guardar
          </button>
          {reserve.saved > 0 && (
            <button type="button" onClick={() => setSheet("WITHDRAWAL")} className="h-11 px-3 text-sm font-bold text-text">Resgatar</button>
          )}
          <button type="button" onClick={() => setMode("edit")} className="h-11 px-3 text-sm font-bold text-text-muted">Editar</button>
          <button type="button" onClick={() => setMode("delete")} className="h-11 px-3 text-sm font-bold text-text-muted">Excluir</button>
        </div>
      )}

      {sheet && (
        <ReserveSheet companyId={companyId} reserve={reserve} initialKind={sheet} readOnly={readOnly} onClose={() => setSheet(undefined)} />
      )}
    </article>
  );
}
