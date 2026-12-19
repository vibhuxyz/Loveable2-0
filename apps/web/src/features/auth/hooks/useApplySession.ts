import { useQueryClient } from "@tanstack/react-query";
import { setBalance } from "@/features/billing/hooks/useCredits";
import { setToken } from "@/shared/lib/httpClient";
import { useAuthStore } from "@/stores/authStore";
import { toSessionUser, type AuthResponse } from "../schemas/authSchemas";

export function useApplySession() {
  const setUser = useAuthStore((s) => s.setUser);
  const queryClient = useQueryClient();

  return (result: AuthResponse) => {
    setToken(result.token);
    setBalance(queryClient, result.user.credits);
    setUser(toSessionUser(result.user));
  };
}
