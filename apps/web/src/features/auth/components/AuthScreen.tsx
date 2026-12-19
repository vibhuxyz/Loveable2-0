import { useCallback, useState } from "react";
import { LandingPage } from "@/features/landing/components/LandingPage";
import type { CredentialsMode } from "../hooks/useCredentialsAuth";
import { useOAuthReturn } from "../hooks/useOAuthReturn";
import { AuthPage } from "./AuthPage";

type AuthPageState = { isOpen: false } | { isOpen: true; mode: CredentialsMode };

export function AuthScreen() {
  const oauthStatus = useOAuthReturn();
  const [authPage, setAuthPage] = useState<AuthPageState>(() =>
    oauthStatus.kind === "idle" ? { isOpen: false } : { isOpen: true, mode: "login" },
  );
  const close = useCallback(() => setAuthPage({ isOpen: false }), []);

  return (
    <>
      <LandingPage
        onLoginClick={() => setAuthPage({ isOpen: true, mode: "login" })}
        onGetStartedClick={() => setAuthPage({ isOpen: true, mode: "register" })}
      />
      {authPage.isOpen && (
        <AuthPage
          key={authPage.mode}
          initialMode={authPage.mode}
          oauthStatus={authPage.mode === "login" ? oauthStatus : { kind: "idle" }}
          onClose={close}
        />
      )}
    </>
  );
}
