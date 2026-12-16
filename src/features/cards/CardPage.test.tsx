import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { CardsPage } from "./CardsPage";
import { CardPage } from "./CardPage";
import { PrivacyProvider } from "../../shared/privacy/PrivacyProvider";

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
  Element.prototype.scrollIntoView = function () {};
});

const ok = (data: unknown, status = 200) => Promise.resolve({ data, response: new Response(null, { status }) });

const summary = (month: string, total: number, status: string, paid = 0) => ({
  month, closingDate: `${month}-03`, dueDate: `${month}-10`, total, paid, remaining: Math.max(0, total - paid), status,
});

/** Os números do teste de integração da API: TV de 1.000 em 10x e mercado de 250,35 à vista. */
const CARD = {
  id: 9, nickname: "Roxinho", lastDigits: "1234", kind: "PHYSICAL", closingDay: 3, dueDay: 10, limit: 5000, used: 1250.35,
  available: 3749.65, archived: false, currentInvoice: summary("2027-01", 350.35, "OPEN"),
};

const INVOICE = {
  cardId: 9, summary: summary("2026-12", 100, "OVERDUE"),
  items: [{ transactionId: 1, purchaseId: 1, categoryId: 5, description: "TV", date: "2026-11-20", amount: 100, installmentNumber: 1, installmentCount: 10 }],
  payments: [],
};

function serve() {
  mocks.GET.mockImplementation((path: string, options?: { params?: { path?: { month?: string } } }) => {
    if (path === "/cards") return ok([CARD]);
    if (path === "/cards/{cardId}/invoices") return ok([summary("2026-12", 100, "OVERDUE"), summary("2027-01", 350.35, "OPEN")]);
    if (path === "/cards/{cardId}/invoices/{month}") {
      return ok(options?.params?.path?.month === "2026-12" ? INVOICE : { ...INVOICE, summary: summary("2027-01", 350.35, "OPEN"), items: [] });
    }
    if (path === "/categories") return ok([{ id: 5, name: "Eletrônicos", type: "EXPENSE", color: "SKY", icon: "OTHER", archived: false }]);
    throw new Error(`GET inesperado: ${path}`);
  });
}

function open(path: string) {
  const router = createMemoryRouter(
    [{ path: "/cards", element: <CardsPage /> }, { path: "/cards/:cardId", element: <CardPage /> }, { path: "/account", element: <p>conta</p> }],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <PrivacyProvider>
        <RouterProvider router={router} />
      </PrivacyProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
  serve();
});

describe("Cartões", () => {
  it("lista o cartão com o limite usado e a fatura atual", async () => {
    open("/cards");

    expect(await screen.findByText("Roxinho •••• 1234")).toBeInTheDocument();
    expect(screen.getByText(/R\$\s3\.749,65/)).toBeInTheDocument();
    expect(screen.getByText("Aberta")).toBeInTheDocument();
  });

  it("cadastra um cartão com os 4 últimos dígitos", async () => {
    mocks.POST.mockReturnValue(ok(CARD, 201));
    open("/cards");
    await userEvent.click(await screen.findByRole("button", { name: "Novo cartão" }));
    const sheet = screen.getByRole("dialog", { name: "Novo cartão" });

    await userEvent.type(within(sheet).getByLabelText("4 últimos dígitos"), "12a34");
    await userEvent.click(within(sheet).getByRole("button", { name: "Virtual" }));
    await userEvent.selectOptions(within(sheet).getByLabelText("Fecha no dia"), "3");
    await userEvent.type(within(sheet).getByLabelText("Limite total"), "500000");
    await userEvent.click(within(sheet).getByRole("button", { name: "Cadastrar cartão" }));

    expect(mocks.POST).toHaveBeenCalledWith("/cards", {
      body: { nickname: undefined, lastDigits: "1234", kind: "VIRTUAL", closingDay: 3, dueDay: 10, limit: 5000 },
    });
  });

  it("na fatura escolhida, mostra a parcela e paga o que falta", async () => {
    mocks.POST.mockReturnValue(ok({ ...INVOICE, summary: summary("2026-12", 100, "PAID", 100) }, 201));
    open("/cards/9?month=2026-12");

    const invoice = await screen.findByRole("region", { name: "Fatura de Dezembro de 2026" });
    expect(await within(invoice).findByText("TV")).toBeInTheDocument();
    expect(within(invoice).getByText(/Parcela 1 de 10/)).toBeInTheDocument();
    expect(within(invoice).getByText("Vencida")).toBeInTheDocument();

    await userEvent.click(within(invoice).getByRole("button", { name: "Pagar fatura" }));
    const sheet = screen.getByRole("dialog", { name: "Pagar fatura" });
    await userEvent.click(within(sheet).getByRole("button", { name: "Registrar pagamento" }));

    expect(mocks.POST).toHaveBeenCalledWith("/cards/{cardId}/invoices/{month}/payments", expect.objectContaining({
      params: { path: { cardId: 9, month: "2026-12" } },
      body: expect.objectContaining({ amount: 100 }),
    }));
  });

  it("sem mês na URL, abre a fatura atual", async () => {
    open("/cards/9");
    expect(await screen.findByRole("region", { name: "Fatura de Janeiro de 2027" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /jan · atual/i, pressed: true })).toBeInTheDocument();
  });
});
