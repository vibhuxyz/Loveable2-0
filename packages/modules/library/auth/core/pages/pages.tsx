import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ForgotPasswordForm, ResetPasswordForm, SignInForm, SignUpForm } from "../ui";
import { authConfig } from "../settings";

function Centered({ children }: { children: ReactNode }) {
  return <main className="flex min-h-svh items-center justify-center p-6">{children}</main>;
}

export function SignInPage() {
  return (
    <Centered>
      <SignInForm redirectTo={authConfig.afterSignInPath} canResetPassword={authConfig.passwordReset} />
    </Centered>
  );
}

export function SignUpPage() {
  return (
    <Centered>
      <SignUpForm redirectTo={authConfig.afterSignInPath} minLength={authConfig.passwordMinLength} />
    </Centered>
  );
}

export function ForgotPasswordPage() {
  if (!authConfig.passwordReset) notFound();
  return (
    <Centered>
      <ForgotPasswordForm />
    </Centered>
  );
}

export function ResetPasswordPage({ token }: { token: string }) {
  if (!authConfig.passwordReset) notFound();
  return (
    <Centered>
      <ResetPasswordForm token={token} minLength={authConfig.passwordMinLength} />
    </Centered>
  );
}
