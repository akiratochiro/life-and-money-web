import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../../shared/api/client";
import { unwrap } from "../../shared/api/problem";
import { useInvalidate } from "../../shared/api/invalidation";

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => unwrap(api.GET("/users/me")),
  });
}


/** O saldo disponível de hoje (decisão 43). Debaixo de "dashboard": toda transação, fatura ou conta paga recarrega. */
export function useBalance() {
  return useQuery({
    queryKey: ["dashboard", "balance"],
    queryFn: () => unwrap(api.GET("/dashboard/balance")),
  });
}

type Finances = { salaryDay?: number; openingBalance?: number; openingBalanceDate?: string };

/**
 * Salva o dia do salário ou o saldo inicial sem apagar o outro: o PUT troca os três de uma vez, então o que não
 * muda vai como está no perfil. O dia mora em Minha conta e o saldo no Início (decisão 44).
 */
export function useSaveFinances() {
  const me = useMe();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (change: Finances) => {
      const current = me.data;
      const body: Finances = {
        salaryDay: current?.salaryDay ?? undefined,
        openingBalance: current?.openingBalance ?? undefined,
        openingBalanceDate: current?.openingBalanceDate ?? undefined,
        ...change,
      };
      return unwrap(api.PUT("/users/me/finances", { body }));
    },
    onSuccess: () => invalidate("finances"),
  });
}
