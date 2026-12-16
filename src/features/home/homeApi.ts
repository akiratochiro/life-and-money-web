import { useQuery } from "@tanstack/react-query";
import { api } from "../../shared/api/client";
import { unwrap } from "../../shared/api/problem";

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
