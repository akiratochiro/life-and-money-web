import { useState, type FormEvent } from "react";
import { useNavigate, Link } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { DELETE_CONFIRMATION, deleteAccount, downloadAccountExport } from "./accountApi";
import { useMe } from "../home/homeApi";
import { useLogout } from "../auth/useLogout";
import { endSession } from "../../shared/auth/session";
import { ApiError } from "../../shared/api/problem";
import { formatWait, useRetryCountdown } from "../../shared/api/useRetryCountdown";
import { Card } from "../../shared/ui/Card";
import { TextField } from "../../shared/ui/TextField";
import { PendingLabel } from "../../shared/ui/PendingLabel";
import { CompanySection } from "../company/CompanySection";
import { SupportSheet } from "./SupportSheet";
import { FinancesCard } from "./FinancesCard";

export function AccountPage() {
  const me = useMe();
  const logout = useLogout();
  const exportData = useMutation({ mutationFn: () => downloadAccountExport() });

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-2xl font-semibold">Minha conta</h1>
      </header>

      <Card className="flex flex-col gap-1">
        {me.data ? (
          <>
            <p className="font-display text-lg font-semibold">{me.data.name}</p>
            <p className="text-sm text-text-soft">{me.data.email}</p>
            <p className="mt-2 text-xs text-text-muted">
              Conta criada em{" "}
              {new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" }).format(
                new Date(me.data.createdAt),
              )}
            </p>
          </>
        ) : (
          <div className="h-16 motion-safe:animate-pulse rounded-2xl bg-sunken" />
        )}
      </Card>

      <FinancesCard />

      <Card className="flex flex-col gap-3">
        <h2 className="font-display text-base font-semibold">Cartões</h2>
        <p className="text-sm leading-relaxed text-text-soft">
          Seus cartões de crédito, com a fatura atual, as anteriores e as próximas, as parcelas e o limite usado.
        </p>
        <Link to="/cards" className="-my-2 flex min-h-11 items-center self-start text-sm font-bold text-link">
          Ver meus cartões
        </Link>
      </Card>

      <CompanySection />

      <Card className="flex flex-col gap-3">
        <h2 className="font-display text-base font-semibold">Seus dados</h2>
        <p className="text-sm leading-relaxed text-text-soft">
          Baixe um arquivo JSON com tudo o que está na sua conta: categorias, transações, orçamento, metas, contas e empresas.
        </p>
        <button
          type="button"
          onClick={() => exportData.mutate()}
          disabled={exportData.isPending}
          className="-my-2 flex min-h-11 items-center self-start text-sm font-bold text-link disabled:opacity-60"
        >
          <PendingLabel pending={exportData.isPending} pendingText="Preparando o arquivo…">Exportar meus dados</PendingLabel>
        </button>
        {exportData.error && (
          <p role="alert" className="text-sm font-semibold text-danger-strong">
            {exportData.error.message}
          </p>
        )}
        <Link to="/privacy" className="-my-2 flex min-h-11 items-center self-start text-sm font-bold text-link">
          Como seus dados são tratados
        </Link>
      </Card>

      <Card>
        <button type="button" onClick={logout} className="-my-3 flex min-h-11 items-center text-sm font-bold text-text">
          Sair da conta
        </button>
      </Card>

      <DeleteAccountSection />

      {/* Discreto de propósito: um link pequeno no fim da tela, para quem procura ajuda (decisão 35). */}
      <SupportLink email={me.data?.email} />

      {/* A licença CC BY 4.0 dessas ilustrações pede o crédito. */}
      <p className="px-1 text-label text-text-muted">
        Ilustrações do porco e da moeda:{" "}
        <a href="https://github.com/EmojiTwo/emojitwo" target="_blank" rel="noreferrer" className="font-semibold text-link underline">
          EmojiOne
        </a>{" "}
        e{" "}
        <a href="https://github.com/jdecked/twemoji" target="_blank" rel="noreferrer" className="font-semibold text-link underline">
          Twemoji
        </a>
        , sob a licença{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/deed.pt_BR" target="_blank" rel="noreferrer" className="font-semibold text-link underline">
          CC BY 4.0
        </a>
        .
      </p>
    </div>
  );
}

function DeleteAccountSection() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");

  const mutation = useMutation({
    mutationFn: (value: string) => deleteAccount(value),
    onSuccess: () => {
      // A API já apagou a sessão e o cookie; aqui só some o que ficou na memória da aba.
      queryClient.clear();
      endSession({ expired: false });
      navigate("/login", { replace: true, state: { accountDeleted: true } });
    },
  });

  const wait = useRetryCountdown(mutation.error);
  const apiError = mutation.error instanceof ApiError ? mutation.error : undefined;
  const passwordError = apiError?.fieldErrors.password;
  const otherError = apiError && !passwordError && apiError.status !== 429 ? apiError.message : undefined;
  const confirmed = confirmation === DELETE_CONFIRMATION && password.length > 0;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (confirmed) {
      mutation.mutate(password);
    }
  }

  if (!open) {
    return (
      <Card className="flex flex-col gap-3">
        <h2 className="font-display text-base font-semibold">Excluir conta</h2>
        <p className="text-sm leading-relaxed text-text-soft">
          Apaga a conta e todos os dados dela. Não dá para desfazer.
        </p>
        <button type="button" onClick={() => setOpen(true)} className="-my-2 flex min-h-11 items-center self-start text-sm font-bold text-danger-strong">
          Quero excluir minha conta
        </button>
      </Card>
    );
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h2 className="font-display text-base font-semibold text-danger-strong">Excluir conta</h2>
          <p className="text-sm leading-relaxed text-text-soft">
            Isso apaga para sempre suas categorias, transações, orçamento e metas. Se quiser guardar uma
            cópia, exporte seus dados antes.
          </p>
        </div>

        <TextField
          label={`Digite ${DELETE_CONFIRMATION} para confirmar`}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
        />
        <TextField
          label="Sua senha"
          type="password"
          autoComplete="current-password"
          value={password}
          error={passwordError}
          onChange={(e) => setPassword(e.target.value)}
        />

        {wait > 0 && (
          <p role="alert" className="text-sm font-semibold text-danger-strong">
            Muitas tentativas. Tente de novo em {formatWait(wait)}.
          </p>
        )}
        {otherError && (
          <p role="alert" className="text-sm font-semibold text-danger-strong">
            {otherError}
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="submit"
            disabled={!confirmed || mutation.isPending || wait > 0}
            className="h-14 rounded-full bg-danger px-6 font-bold text-on-accent transition active:scale-95 disabled:opacity-40"
          >
            <PendingLabel pending={mutation.isPending} pendingText="Excluindo…">Excluir minha conta</PendingLabel>
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="h-14 rounded-full px-6 font-bold text-text-muted"
          >
            Cancelar
          </button>
        </div>
      </form>
    </Card>
  );
}

function SupportLink({ email }: { email?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <p className="px-1 text-sm text-text-muted">
        Precisa de ajuda?{" "}
        <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center font-bold text-link underline">
          Fale com o suporte
        </button>
      </p>
      <SupportSheet email={email} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
