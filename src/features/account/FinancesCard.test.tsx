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

describe("Salário em Minha conta (decisão 44)", () => {
  it("pede só o dia do salário, sem o saldo", async () => {
    open();
    await userEvent.click(await screen.findByRole("button", { name: "Informar o dia do salário" }));

    expect(screen.getByLabelText("Dia do salário")).toBeInTheDocument();
    expect(screen.queryByLabelText("Saldo da conta")).not.toBeInTheDocument();
  });

  it("salvar o dia mantém o saldo que já estava no perfil", async () => {
    const me = { ...ME, salaryDay: 5, openingBalance: -350.4, openingBalanceDate: "2026-12-01" };
    mocks.PUT.mockReturnValue(ok({ ...me, salaryDay: 10 }));
    open(me);
    expect(await screen.findByText("todo dia 5")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Editar" }));
    await userEvent.selectOptions(screen.getByLabelText("Dia do salário"), "10");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(mocks.PUT).toHaveBeenCalledWith("/users/me/finances", {
      body: { salaryDay: 10, openingBalance: -350.4, openingBalanceDate: "2026-12-01" },
    });
  });
});
