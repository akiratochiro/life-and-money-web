import { useState } from "react";
import { Link } from "react-router";
import { usePrivacy } from "../../shared/privacy/privacyContext";
import { Money } from "../../shared/ui/Money";
import { AnimatedMoney } from "../../shared/ui/AnimatedMoney";
import { EyeIcon, EyeOffIcon } from "../../shared/ui/icons";
import { formatDate, monthName } from "../../shared/lib/dates";
import { useBalance } from "./homeApi";
import { OpeningBalanceSheet } from "./OpeningBalanceSheet";

type Props = { month: string; income: number; expense: number; saving: number };

/**
 * O card do Início. Com o saldo inicial informado (decisão 43), o número grande é o disponível: o saldo atual
 * menos as compras no crédito em aberto e as contas que vencem até o próximo salário; o saldo atual aparece
 * menor, logo abaixo, e um toque nele abre o ajuste do saldo (decisão 44). Sem o saldo inicial, o número grande
 * continua sendo o saldo do mês, com o convite para informar.
 * O resumo do mês (entrou, saiu, guardou) fica nos dois casos.
 */
export function BalanceCard({ month, income, expense, saving }: Props) {
  const { hidden, toggle } = usePrivacy();
  const balance = useBalance();
  const [adjusting, setAdjusting] = useState(false);
  const data = balance.data;
  const monthBalance = income - expense - saving;
  const expenseShare = income > 0 ? Math.min((expense / income) * 100, 100) : 0;
  const savingShare = income > 0 ? Math.min((saving / income) * 100, 100 - expenseShare) : 0;
  const configured = data?.configured && data.available != null && data.current;
  const until = data?.fixed.salaryDay != null ? `até o salário (${formatDate(data.fixed.nextPayday)})` : "até o fim do mês";

  return (
    <section aria-label="Saldo" className="flex flex-col gap-4 rounded-hero bg-surface p-6 shadow-card">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-text-muted">
          {configured ? "Disponível para gastar" : `Saldo de ${monthName(month)}`}
        </span>
        <button
          type="button"
          onClick={toggle}
          aria-label={hidden ? "Mostrar valores" : "Ocultar valores"}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-sunken transition active:scale-95"
        >
          {hidden ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>

      {configured ? (
        <div className="-mt-2 flex flex-col gap-1">
          <AnimatedMoney
            value={data.available!}
            className={`font-display text-4xl font-bold tracking-tight ${data.available! < 0 ? "text-danger-strong" : ""}`}
          />
          <button type="button" onClick={() => setAdjusting(true)} aria-label="Saldo atual: ajustar o saldo da conta"
            className="-my-2 flex min-h-11 items-center gap-1 self-start text-sm text-text-soft">
            Saldo atual <Money value={data.current!.total} className="font-bold text-text" />
            <span className="font-bold text-link">· ajustar</span>
          </button>
          <dl className="mt-2 flex flex-col gap-1 rounded-2xl bg-sunken px-4 py-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt>
                <Link to="/cards" className="inline-flex min-h-11 items-center font-semibold text-link">Compras no crédito</Link>
              </dt>
              <dd className="m-0 shrink-0 whitespace-nowrap font-semibold">−&nbsp;<Money value={data.credit.total} /></dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt>
                <Link to="/bills" className="inline-flex min-h-11 items-center font-semibold text-link">Despesas fixas {until}</Link>
              </dt>
              <dd className="m-0 shrink-0 whitespace-nowrap font-semibold">−&nbsp;<Money value={data.fixed.total} /></dd>
            </div>
          </dl>
        </div>
      ) : (
        <AnimatedMoney
          value={monthBalance}
          className={`font-display text-4xl font-bold tracking-tight ${monthBalance < 0 ? "text-danger-strong" : ""}`}
        />
      )}

      {income > 0 && (
        <div className="flex h-2.5 gap-1" aria-hidden="true">
          <div className="rounded-full bg-expense" style={{ width: `${expenseShare}%` }} />
          <div className="rounded-full bg-saving" style={{ width: `${savingShare}%` }} />
          <div className="flex-1 rounded-full bg-track" />
        </div>
      )}

      <dl className="grid grid-cols-3 gap-2">
        <Figure label="Entrou" dot="bg-income" value={income} />
        <Figure label="Saiu" dot="bg-expense" value={expense} />
        <Figure label="Guardou" dot="bg-saving" value={saving} />
      </dl>

      {!configured && (
        <p className="rounded-2xl bg-sunken px-4 py-3 text-sm leading-snug text-text-soft">
          {income > 0 ? (
            <>Já entraram <Money value={income} /> neste mês. Os limites em porcentagem já consideram esse valor.</>
          ) : (
            <>Sua receita deste mês ainda não entrou. Os limites em porcentagem vão subir quando ela chegar.</>
          )}{" "}
          {data && (
            <button type="button" onClick={() => setAdjusting(true)} className="inline-flex min-h-11 items-center font-bold text-link">
              Informe seu saldo para ver quanto pode gastar.
            </button>
          )}
        </p>
      )}
      <OpeningBalanceSheet open={adjusting} onClose={() => setAdjusting(false)} />
    </section>
  );
}

function Figure({ label, dot, value }: { label: string; dot: string; value: number }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="flex items-center gap-1.5 text-xs font-semibold text-text-muted">
        <span className={`h-2 w-2 rounded-full ${dot}`} />
        {label}
      </dt>
      <dd className="m-0 text-[15px] font-bold">
        <AnimatedMoney value={value} />
      </dd>
    </div>
  );
}
