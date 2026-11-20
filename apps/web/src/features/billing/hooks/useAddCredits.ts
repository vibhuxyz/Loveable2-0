import { useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { billingApi } from "../api/billingApi";
import { creditsQueryKey, setBalance } from "./useCredits";

interface PendingTopUp {
  amount: number;
  idempotencyKey: string;
}

export function useAddCredits() {
  const queryClient = useQueryClient();
  const pendingTopUp = useRef<PendingTopUp | null>(null);

  return useMutation({
    mutationFn: (amount: number) => {
      const pending = pendingTopUp.current;
      const idempotencyKey = pending?.amount === amount ? pending.idempotencyKey : crypto.randomUUID();
      pendingTopUp.current = { amount, idempotencyKey };
      return billingApi.addCredits(amount, idempotencyKey);
    },
    onSuccess: (data) => {
      pendingTopUp.current = null;
      setBalance(queryClient, data.credits);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: creditsQueryKey });
    },
  });
}
