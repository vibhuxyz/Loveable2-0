import { useEffect, useState, type ReactNode } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { AuthScreen } from "@/features/auth/components/AuthScreen";
import { AUTH_PATHS } from "@/features/auth/constants";
import { readReturnPath, rememberReturnPath } from "@/features/auth/return-path";

function authModeFor(pathname: string) {
  if (pathname === AUTH_PATHS.login) return "login";
  if (pathname === AUTH_PATHS.register) return "register";
  return null;
}

function RequireSignIn({ from }: { from: string }) {
  const router = useRouter();
  const [returnPath] = useState(from);
  useEffect(() => {
    rememberReturnPath(returnPath);
    router.history.replace(AUTH_PATHS.login);
  }, [router, returnPath]);
  return null;
}

function ReturnAfterSignIn() {
  const router = useRouter();
  const [returnPath] = useState(() => readReturnPath() ?? "/");
  useEffect(() => {
    rememberReturnPath(undefined);
    router.history.replace(returnPath);
  }, [router, returnPath]);
  return null;
}

export function SessionGate({ isSignedIn, children }: { isSignedIn: boolean; children: ReactNode }) {
  const { pathname, href } = useRouterState({ select: (state) => state.location });
  const mode = authModeFor(pathname);

  if (isSignedIn) return mode ? <ReturnAfterSignIn /> : children;
  if (mode || pathname === "/") return <AuthScreen mode={mode} />;
  return <RequireSignIn from={href} />;
}
