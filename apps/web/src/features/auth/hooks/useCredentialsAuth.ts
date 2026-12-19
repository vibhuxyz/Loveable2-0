import { useMutation } from "@tanstack/react-query";
import { authApi } from "../api/authApi";
import { useApplySession } from "./useApplySession";

export type CredentialsMode = "login" | "register";

export function useCredentialsAuth(mode: CredentialsMode) {
  const applySession = useApplySession();

  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      mode === "login"
        ? authApi.login(email, password)
        : authApi.register(email, password),
    onSuccess: applySession,
  });
}
