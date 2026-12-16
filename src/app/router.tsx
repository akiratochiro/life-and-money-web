import { createBrowserRouter } from "react-router";
import { AppShell } from "./AppShell";
import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { ForgotPasswordPage } from "../features/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "../features/auth/ResetPasswordPage";
import { ConfirmEmailPage } from "../features/auth/ConfirmEmailPage";
import { RequireAuth } from "../features/auth/RequireAuth";
import { HomePage } from "../features/home/HomePage";
import { NewTransactionPage } from "../features/transactions/NewTransactionPage";
import { TransactionsPage } from "../features/transactions/TransactionsPage";
import { CategoriesPage } from "../features/categories/CategoriesPage";
import { BudgetPage } from "../features/budget/BudgetPage";
import { GoalsPage } from "../features/goals/GoalsPage";
import { AnalyticsPage } from "../features/analytics/AnalyticsPage";
import { AccountPage } from "../features/account/AccountPage";
import { BillsPage } from "../features/bills/BillsPage";
import { CalendarPage, CompanyCalendarPage } from "../features/calendar/CalendarPage";
import { AccountantPage } from "../features/accountant/AccountantPage";
import { PrivacyPage } from "../features/legal/PrivacyPage";
import { CompanyLayout } from "../features/company/CompanyLayout";
import { CompanyOverviewPage } from "../features/company/CompanyOverviewPage";
import { InvoicesPage } from "../features/invoices/InvoicesPage";
import { ExpensesPage } from "../features/companyExpenses/ExpensesPage";
import { TaxesPage } from "../features/taxes/TaxesPage";
import { WithdrawalsPage } from "../features/withdrawals/WithdrawalsPage";
import { ReservesPage } from "../features/companyReserves/ReservesPage";
import { CardsPage } from "../features/cards/CardsPage";
import { CardPage } from "../features/cards/CardPage";

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/reset-password", element: <ResetPasswordPage /> },
  { path: "/confirm-email", element: <ConfirmEmailPage /> },
  // Pública: quem ainda vai criar a conta precisa poder ler antes.
  { path: "/privacy", element: <PrivacyPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: "/", element: <HomePage /> },
          { path: "/categories", element: <CategoriesPage /> },
          { path: "/transactions", element: <TransactionsPage /> },
          { path: "/transactions/new", element: <NewTransactionPage /> },
          { path: "/budget", element: <BudgetPage /> },
          { path: "/goals", element: <GoalsPage /> },
          { path: "/bills", element: <BillsPage /> },
          { path: "/calendar", element: <CalendarPage /> },
          { path: "/analytics", element: <AnalyticsPage /> },
          { path: "/account", element: <AccountPage /> },
          { path: "/cards", element: <CardsPage /> },
          { path: "/cards/:cardId", element: <CardPage /> },
          {
            path: "/companies/:companyId",
            element: <CompanyLayout />,
            children: [
              { index: true, element: <CompanyOverviewPage /> },
              { path: "invoices", element: <InvoicesPage /> },
              { path: "expenses", element: <ExpensesPage /> },
              { path: "fixed-expenses", element: <ExpensesPage fixed /> },
              { path: "reserves", element: <ReservesPage /> },
              { path: "taxes", element: <TaxesPage /> },
              { path: "withdrawals", element: <WithdrawalsPage /> },
              { path: "calendar", element: <CompanyCalendarPage /> },
              { path: "accountant", element: <AccountantPage /> },
            ],
          },
        ],
      },
    ],
  },
]);