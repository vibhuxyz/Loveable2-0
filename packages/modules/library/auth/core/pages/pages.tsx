import { notFound } from "next/navigation";
import { AuthShell, ForgotPasswordForm, ResetPasswordForm, SignInForm, SignUpForm } from "../ui";
import { authConfig } from "../settings";

const { appearance } = authConfig;

export function SignInPage() {
  return (
    <AuthShell appearance={appearance} mode="sign-in">
      <SignInForm redirectTo={authConfig.afterSignInPath} canResetPassword={authConfig.passwordReset} />
    </AuthShell>
  );
}

export function SignUpPage() {
  return (
    <AuthShell appearance={appearance} mode="sign-up">
      <SignUpForm redirectTo={authConfig.afterSignInPath} minLength={authConfig.passwordMinLength} />
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  if (!authConfig.passwordReset) notFound();
  return (
    <AuthShell appearance={appearance} mode="forgot">
      <ForgotPasswordForm />
    </AuthShell>
  );
}

export function ResetPasswordPage({ token }: { token: string }) {
  if (!authConfig.passwordReset) notFound();
  return (
    <AuthShell appearance={appearance} mode="reset">
      <ResetPasswordForm token={token} minLength={authConfig.passwordMinLength} />
    </AuthShell>
  );
}
