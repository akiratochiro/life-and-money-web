import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { BalanceCard } from "./BalanceCard";
import { PrivacyProvider } from "../../shared/privacy/PrivacyProvider";

const mocks = vi.hoisted(() => ({ GET: vi.fn(), PUT: vi.fn() }));
vi.mock("../../shared/api/client", () => ({ api: mocks }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});

const ok = (data: unknown) => Promise.resolve({ data, response: new Response(null, { status: 200 }) });

/** Os números do teste de integração da API: saldo 3.250, crédito 300, fixas 620, disponível 2.330. */
const BALANCE = {
  asOf: "2026-12-16", configured: true,
  current: { total: 3250, openingBalance: 1000, openingBalanceDate: "2026-12-01", income: 3000, expenses: 250, savings: 300, invoicePayments: 200 },
  credit: { total: 300, openInvoices: 1 },
  fixed: { total: 620, cycleStart: "2026-12-05", nextPayday: "2027-01-05", salaryDay: 5, items: [] },
  available: 2330,
};

const ME = { id: 1, name: "Ana", email: "ana@test.dev", createdAt: "", salaryDay: 5 };

function open(balance: unknown, me: object = ME) {
  mocks.GET.mockImplementation((path: string) => ok(path === "/users/me" ? me : balance));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PrivacyProvider>
        <MemoryRouter>
          <BalanceCard month="2026-12" income={3000} expense={250} saving={300} />
        </MemoryRouter>
      </PrivacyProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => Object.values(mocks).forEach((mock) => mock.mockReset()));

describe("card de saldo do Início (decisão 43)", () => {
  it("com o saldo informado, o número grande é o disponível e o saldo atual vem menor", async () => {
    open(BALANCE);
    const card = screen.getByRole("region", { name: "Saldo" });

    expect(await within(card).findByText("Disponível para gastar")).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: /Saldo atual/ })).toHaveTextContent(/R\$\s3\.250,00/);
    expect(within(card).getByRole("link", { name: "Compras no crédito" })).toHaveAttribute("href", "/cards");
    expect(within(card).getByRole("link", { name: /Despesas fixas até o salário/ })).toHaveAttribute("href", "/bills");
    expect(within(card).getByText(/R\$\s620,00/)).toBeInTheDocument();
  });

  it("sem o saldo inicial, fica o saldo do mês e o convite para informar", async () => {
    open({ ...BALANCE, configured: false, current: undefined, available: undefined });
    const card = screen.getByRole("region", { name: "Saldo" });

    expect(within(card).getByText("Saldo de dezembro")).toBeInTheDocument();
    await userEvent.click(await within(card).findByRole("button", { name: /Informe seu saldo/ }));

    const sheet = screen.getByRole("dialog", { name: "Saldo da conta" });
    mocks.PUT.mockReturnValue(ok({ ...ME, openingBalance: 2500, openingBalanceDate: "2026-12-16" }));
    await userEvent.type(await within(sheet).findByLabelText("Saldo da conta"), "250000");
    await userEvent.clear(within(sheet).getByLabelText("Saldo no começo do dia"));
    await userEvent.type(within(sheet).getByLabelText("Saldo no começo do dia"), "2026-12-16");
    await userEvent.click(within(sheet).getByRole("button", { name: "Salvar saldo" }));

    // O dia do salário que já estava no perfil vai junto: o PUT troca os três de uma vez.
    expect(mocks.PUT).toHaveBeenCalledWith("/users/me/finances", {
      body: { salaryDay: 5, openingBalance: 2500, openingBalanceDate: "2026-12-16" },
    });
  });

  it("tocar no saldo atual abre o ajuste com o saldo de hoje", async () => {
    open(BALANCE, { ...ME, openingBalance: 1000, openingBalanceDate: "2026-12-01" });
    await userEvent.click(await screen.findByRole("button", { name: /Saldo atual/ }));

    const sheet = screen.getByRole("dialog", { name: "Saldo da conta" });
    const field = (await within(sheet).findByLabelText("Saldo da conta")) as HTMLInputElement;
    expect(field.value).toMatch(/^R\$\s1\.000,00$/);
  });
});
