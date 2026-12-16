import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ReservesPage } from "./ReservesPage";
import { todayIso } from "../../shared/lib/dates";

const mocks = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn(), PUT: vi.fn(), DELETE: vi.fn() }));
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

const ok = (data: unknown, status = 200) => Promise.resolve({ data, response: new Response(null, { status }) });
const problem = (status: number, detail: string) => Promise.resolve({ error: { detail }, response: new Response(null, { status }) });

const RESERVE = {
  id: 3, name: "Aquisição de equipamento", targetAmount: 6000, deadline: "2027-05-31", saved: 1500, remaining: 4500,
  monthlyNeeded: 750, status: "IN_PROGRESS",
};

function serve(reserves: unknown[] = [RESERVE]) {
  mocks.GET.mockImplementation((path: string) => {
    if (path === "/companies/{companyId}/reserves") return ok(reserves);
    if (path === "/companies/{companyId}/reserves/{reserveId}/movements") {
      return ok([{ id: 9, reserveId: 3, kind: "DEPOSIT", amount: 1500, date: "2026-11-01" }]);
    }
    throw new Error(`GET inesperado: ${path}`);
  });
}

function open(archived = false) {
  const router = createMemoryRouter(
    [{ path: "/c", element: <Outlet context={{ id: 7, archived }} />, children: [{ index: true, element: <ReservesPage /> }] }],
    { initialEntries: ["/c"] },
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
  serve();
});

describe("Minhas reservas", () => {
  it("mostra o guardado, o alvo e quanto guardar por mês", async () => {
    open();

    expect(await screen.findByText("Aquisição de equipamento")).toBeInTheDocument();
    expect(screen.getByText("Juntando")).toBeInTheDocument();
    expect(screen.getByText(/^R\$\s750,00$/)).toBeInTheDocument();
  });

  it("cria uma reserva sem prazo", async () => {
    mocks.POST.mockReturnValue(ok({ ...RESERVE, id: 4, name: "13º", deadline: undefined }, 201));
    open();
    await userEvent.click(await screen.findByRole("button", { name: "Nova reserva" }));

    await userEvent.type(screen.getByLabelText("Nome da reserva"), "13º");
    await userEvent.type(screen.getByLabelText("Quanto juntar"), "300000");
    await userEvent.click(screen.getByRole("button", { name: "Criar reserva" }));

    expect(mocks.POST).toHaveBeenCalledWith("/companies/{companyId}/reserves", {
      params: { path: { companyId: 7 } },
      body: { name: "13º", targetAmount: 3000, deadline: undefined },
    });
  });

  it("resgatar manda o movimento e mostra a recusa da API", async () => {
    mocks.POST.mockReturnValue(problem(422, "A reserva tem R$ 1.500,00: não dá para resgatar mais que isso."));
    open();
    await userEvent.click(await screen.findByRole("button", { name: "Resgatar" }));
    const sheet = screen.getByRole("dialog", { name: "Aquisição de equipamento" });

    expect(within(sheet).getByRole("button", { name: "Resgatar", pressed: true })).toBeInTheDocument();
    await userEvent.type(within(sheet).getByLabelText("Valor"), "200000");
    const submit = within(sheet).getAllByRole("button", { name: "Resgatar" }).find((button) => button.getAttribute("type") === "submit");
    await userEvent.click(submit!);

    expect(mocks.POST).toHaveBeenCalledWith("/companies/{companyId}/reserves/{reserveId}/movements", {
      params: { path: { companyId: 7, reserveId: 3 } },
      body: { kind: "WITHDRAWAL", amount: 2000, date: todayIso() },
    });
    expect(await within(sheet).findByRole("alert")).toHaveTextContent("não dá para resgatar mais que isso");
  });

  it("empresa arquivada: só leitura", async () => {
    open(true);

    expect(await screen.findByText("Aquisição de equipamento")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nova reserva" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar" })).not.toBeInTheDocument();
  });
});
