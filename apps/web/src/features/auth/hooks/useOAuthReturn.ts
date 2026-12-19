import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { authApi } from "../api/authApi";
import { readOAuthReturn } from "../api/oauthReturn";
import { useApplySession } from "./useApplySession";

export type OAuthReturnStatus =
  | { kind: "idle" }
  | { kind: "signing-in" }
  | { kind: "error"; message: string };

function clearHash(): void {
  window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
}

export function useOAuthReturn(): OAuthReturnStatus {
  const [initial] = useState(() => readOAuthReturn(window.location.hash));
  const applySession = useApplySession();
  const exchange = useMutation({ mutationFn: authApi.exchangeOAuthCode, onSuccess: applySession });
  const { mutate } = exchange;
  const hasStartedRef = useRef(false);

  useEffect(() => {
    if (initial.kind === "none" || hasStartedRef.current) return;
    hasStartedRef.current = true;
    clearHash();
    if (initial.kind === "code") mutate(initial.code);
  }, [initial, mutate]);

  if (initial.kind === "none") return { kind: "idle" };
  if (initial.kind === "error") return initial;
  if (exchange.error) return { kind: "error", message: exchange.error.message };
  return { kind: "signing-in" };
}
