import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FinancesCard } from "./FinancesCard";

const mocks = vi.hoisted(() => ({ GET: vi.fn(), PUT: vi.fn() }));
vi.mock("../../shared/api/client", () => ({ api: mocks }));

const ok = (data: unknown) => Promise.resolve({ data, response: new Response(null, { status: 200 }) });
const ME = { id: 1, name: "Ana", email: "ana@test.dev", createdAt: "2026-01-01T00:00:00Z" };

function open(me: object = ME) {
  mocks.GET.mockImplementation(() => ok(me));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <FinancesCard />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
});

describe("Salário e saldo", () => {
  it("sem nada informado, convida a informar", async () => {
    open();
    expect(await screen.findByRole("button", { name: "Informar salário e saldo" })).toBeInTheDocument();
  });

  it("mostra o dia e o saldo negativo com o sinal", async () => {
    open({ ...ME, salaryDay: 5, openingBalance: -350.4, openingBalanceDate: "2026-12-01" });
    expect(await screen.findByText("Todo dia 5")).toBeInTheDocument();
    expect(screen.getByText(/−\s?R\$\s350,40 em 1 de dez\.? de 2026/)).toBeInTheDocument();
  });

  it("salva o dia, o saldo e a data", async () => {
    mocks.PUT.mockReturnValue(ok({ ...ME, salaryDay: 5 }));
    open();
    await userEvent.click(await screen.findByRole("button", { name: "Informar salário e saldo" }));

    await userEvent.selectOptions(screen.getByLabelText("Dia do salário"), "5");
    await userEvent.type(screen.getByLabelText("Saldo da conta"), "250000");
    await userEvent.clear(screen.getByLabelText("Data do saldo"));
    await userEvent.type(screen.getByLabelText("Data do saldo"), "2026-12-01");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(mocks.PUT).toHaveBeenCalledWith("/users/me/finances", {
      body: { salaryDay: 5, openingBalance: 2500, openingBalanceDate: "2026-12-01" },
    });
  });
});
