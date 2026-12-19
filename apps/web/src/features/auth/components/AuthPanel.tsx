import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { CredentialsMode } from "../hooks/useCredentialsAuth";
import type { OAuthReturnStatus } from "../hooks/useOAuthReturn";
import { EmailStep } from "./EmailStep";
import { PasswordStep } from "./PasswordStep";

type Step = { kind: "email"; email: string } | { kind: "password"; email: string };

interface AuthPanelProps {
  readonly initialMode: CredentialsMode;
  readonly oauthStatus: OAuthReturnStatus;
}

function SigningIn() {
  return (
    <div role="status" className="flex flex-col items-center gap-3 text-sm text-foreground-secondary">
      <Loader2 className="size-6 animate-spin text-brand-from" aria-hidden />
      <span id="auth-title">Signing you in…</span>
    </div>
  );
}

export function AuthPanel({ initialMode, oauthStatus }: AuthPanelProps) {
  const [step, setStep] = useState<Step>({ kind: "email", email: "" });
  const [mode, setMode] = useState<CredentialsMode>(initialMode);

  if (oauthStatus.kind === "signing-in") return <SigningIn />;

  return (
    <div className="w-full max-w-90">
      {oauthStatus.kind === "error" && step.kind === "email" && (
        <p role="alert" className="mb-6 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">
          {oauthStatus.message}
        </p>
      )}
      {step.kind === "email" ? (
        <EmailStep defaultEmail={step.email} onContinue={(email) => setStep({ kind: "password", email })} />
      ) : (
        <PasswordStep
          email={step.email}
          mode={mode}
          onModeChange={setMode}
          onBack={() => setStep({ kind: "email", email: step.email })}
        />
      )}
    </div>
  );
}
