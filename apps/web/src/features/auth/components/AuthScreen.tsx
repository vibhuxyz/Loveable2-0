import { useCallback, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { LandingPage } from "@/features/landing/components/LandingPage";
import { AUTH_PATHS } from "../constants";
import type { CredentialsMode } from "../hooks/useCredentialsAuth";
import { useOAuthReturn } from "../hooks/useOAuthReturn";
import { rememberReturnPath } from "../return-path";
import { AuthPage } from "./AuthPage";
import { useDocumentTitle } from "@/shared/hooks";

const AUTH_TITLES = { login: "Sign in", register: "Sign up" } as const satisfies Record<CredentialsMode, string>;

interface AuthScreenProps {
  readonly mode: CredentialsMode | null;
}

export function AuthScreen({ mode }: AuthScreenProps) {
  const navigate = useNavigate();
  const oauthStatus = useOAuthReturn();
  const isOAuthReturn = oauthStatus.kind !== "idle";
  useDocumentTitle(mode ? AUTH_TITLES[mode] : undefined);

  useEffect(() => {
    if (!isOAuthReturn) return;
    void navigate({ to: AUTH_PATHS.login, replace: true });
  }, [isOAuthReturn, navigate]);

  const isPlainLanding = mode === null && !isOAuthReturn;
  useEffect(() => {
    if (isPlainLanding) rememberReturnPath(undefined);
  }, [isPlainLanding]);

  const openAuth = (next: CredentialsMode) => void navigate({ to: AUTH_PATHS[next] });
  const close = useCallback(() => void navigate({ to: "/" }), [navigate]);

  return (
    <>
      <LandingPage onGetStartedClick={() => openAuth("register")} />
      {mode && (
        <AuthPage
          mode={mode}
          onModeChange={openAuth}
          oauthStatus={mode === "login" ? oauthStatus : { kind: "idle" }}
          onClose={close}
        />
      )}
    </>
  );
}
