import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BalanceCard } from "./BalanceCard";
import { PrivacyProvider } from "../../shared/privacy/PrivacyProvider";

const mocks = vi.hoisted(() => ({ GET: vi.fn() }));
vi.mock("../../shared/api/client", () => ({ api: mocks }));

const ok = (data: unknown) => Promise.resolve({ data, response: new Response(null, { status: 200 }) });

/** Os números do teste de integração da API: saldo 3.250, crédito 300, fixas 620, disponível 2.330. */
const BALANCE = {
  asOf: "2026-12-16", configured: true,
  current: { total: 3250, openingBalance: 1000, openingBalanceDate: "2026-12-01", income: 3000, expenses: 250, savings: 300, invoicePayments: 200 },
  credit: { total: 300, openInvoices: 1 },
  fixed: { total: 620, cycleStart: "2026-12-05", nextPayday: "2027-01-05", salaryDay: 5, items: [] },
  available: 2330,
};

function open(balance: unknown) {
  mocks.GET.mockImplementation(() => ok(balance));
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

beforeEach(() => mocks.GET.mockReset());

describe("card de saldo do Início (decisão 43)", () => {
  it("com o saldo informado, o número grande é o disponível e o saldo atual vem menor", async () => {
    open(BALANCE);
    const card = screen.getByRole("region", { name: "Saldo" });

    expect(await within(card).findByText("Disponível para gastar")).toBeInTheDocument();
    expect(within(card).getByText(/Saldo atual/)).toHaveTextContent(/R\$\s3\.250,00/);
    expect(within(card).getByRole("link", { name: "Compras no crédito" })).toHaveAttribute("href", "/cards");
    expect(within(card).getByRole("link", { name: /Despesas fixas até o salário/ })).toHaveAttribute("href", "/bills");
    expect(within(card).getByText(/R\$\s620,00/)).toBeInTheDocument();
  });

  it("sem o saldo inicial, fica o saldo do mês e o convite para informar", async () => {
    open({ ...BALANCE, configured: false, current: undefined, available: undefined });
    const card = screen.getByRole("region", { name: "Saldo" });

    expect(await within(card).findByRole("link", { name: /Informe seu saldo/ })).toHaveAttribute("href", "/account");
    expect(within(card).getByText("Saldo de dezembro")).toBeInTheDocument();
  });
});
