import { useEffect, useRef } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/authStore";
import { billingApi } from "../api/billingApi";

export const creditsQueryKey = ["user", "credits"] as const;

const BALANCE_STALE_MS = 15_000;

export interface BalanceSnapshot {
  credits: number;
  spendableCredits?: number | undefined;
}

export function setBalance(queryClient: QueryClient, credits: number): void {
  queryClient.setQueryData<BalanceSnapshot>(creditsQueryKey, (previous) => ({ ...previous, credits }));
}

export function useCredits() {
  const queryClient = useQueryClient();
  const isSignedIn = useAuthStore((s) => s.user != null);
  const seenMutationErrors = useRef(new Set<number>());

  const query = useQuery({
    queryKey: creditsQueryKey,
    queryFn: () => billingApi.getCredits(),
    enabled: isSignedIn,
    staleTime: BALANCE_STALE_MS,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    return queryClient.getMutationCache().subscribe((event) => {
      const mutation = event.mutation;
      if (!mutation || mutation.state.status !== "error") return;
      if (seenMutationErrors.current.has(mutation.mutationId)) return;
      seenMutationErrors.current.add(mutation.mutationId);
      void queryClient.invalidateQueries({ queryKey: creditsQueryKey });
    });
  }, [queryClient]);

  return query;
}

export function useBalance(): number {
  const { data } = useCredits();
  return data?.credits ?? 0;
}
