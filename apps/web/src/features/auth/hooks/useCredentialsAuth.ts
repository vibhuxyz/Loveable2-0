import { useMutation, useQueryClient } from "@tanstack/react-query";
import { setBalance } from "@/features/billing/hooks/useCredits";
import { setToken } from "@/shared/lib/httpClient";
import { useAuthStore } from "@/stores/authStore";
import { authApi } from "../api/authApi";
import { toSessionUser } from "../schemas/authSchemas";

export function useCredentialsAuth(mode: "login" | "register") {
  const setUser = useAuthStore((s) => s.setUser);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      mode === "login"
        ? authApi.login(email, password)
        : authApi.register(email, password),
    onSuccess: (result) => {
      setToken(result.token);
      setBalance(queryClient, result.user.credits);
      setUser(toSessionUser(result.user));
    },
  });
}
