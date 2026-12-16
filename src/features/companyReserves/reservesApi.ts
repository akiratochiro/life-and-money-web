import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../../shared/api/client";
import { expectNoContent, unwrap } from "../../shared/api/problem";
import type { components } from "../../shared/api/schema";
import { useInvalidate } from "../../shared/api/invalidation";

export type Reserve = components["schemas"]["CompanyReserveResponse"];
export type ReserveInput = components["schemas"]["CompanyReserveRequest"];
export type ReserveMovement = components["schemas"]["ReserveMovementResponse"];
export type ReserveMovementInput = components["schemas"]["ReserveMovementRequest"];

/** Debaixo da chave da empresa: arquivar ou mudar a empresa recarrega as reservas também. */
export function useReserves(companyId: number) {
  return useQuery({
    queryKey: ["companies", companyId, "reserves"],
    queryFn: () => unwrap(api.GET("/companies/{companyId}/reserves", { params: { path: { companyId } } })),
  });
}

export function useReserveMovements(companyId: number, reserveId: number) {
  return useQuery({
    queryKey: ["companies", companyId, "reserves", reserveId, "movements"],
    queryFn: () =>
      unwrap(api.GET("/companies/{companyId}/reserves/{reserveId}/movements", { params: { path: { companyId, reserveId } } })),
  });
}

function useReserveMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: fn, onSuccess: () => invalidate("companyReserve") });
}

export function useCreateReserve(companyId: number) {
  return useReserveMutation((body: ReserveInput) =>
    unwrap(api.POST("/companies/{companyId}/reserves", { params: { path: { companyId } }, body })),
  );
}

export function useUpdateReserve(companyId: number) {
  return useReserveMutation(({ reserveId, body }: { reserveId: number; body: ReserveInput }) =>
    unwrap(api.PUT("/companies/{companyId}/reserves/{reserveId}", { params: { path: { companyId, reserveId } }, body })),
  );
}

export function useDeleteReserve(companyId: number) {
  return useReserveMutation((reserveId: number) =>
    expectNoContent(api.DELETE("/companies/{companyId}/reserves/{reserveId}", { params: { path: { companyId, reserveId } } })),
  );
}

export function useMoveReserve(companyId: number) {
  return useReserveMutation(({ reserveId, body }: { reserveId: number; body: ReserveMovementInput }) =>
    unwrap(api.POST("/companies/{companyId}/reserves/{reserveId}/movements", { params: { path: { companyId, reserveId } }, body })),
  );
}

export function useDeleteReserveMovement(companyId: number) {
  return useReserveMutation(({ reserveId, movementId }: { reserveId: number; movementId: number }) =>
    unwrap(
      api.DELETE("/companies/{companyId}/reserves/{reserveId}/movements/{movementId}", {
        params: { path: { companyId, reserveId, movementId } },
      }),
    ),
  );
}
