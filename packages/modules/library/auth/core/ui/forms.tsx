"use client";

import Link from "next/link";
import { AuthForm } from "./AuthForm";

const EMAIL_FIELD = { name: "email", label: "Email", type: "email", autoComplete: "email" } as const;

export function SignInForm({ redirectTo, canResetPassword }: { redirectTo: string; canResetPassword: boolean }) {
  return (
    <AuthForm
      title="Sign in"
      description="Welcome back. Enter your details to continue."
      endpoint="/api/auth/sign-in"
      fields={[EMAIL_FIELD, { name: "password", label: "Password", type: "password", autoComplete: "current-password" }]}
      submitLabel="Sign in"
      redirectTo={redirectTo}
      footer={
        <p className="text-sm text-muted-foreground">
          {canResetPassword && (
            <>
              <Link href="/forgot-password" className="underline">
                Forgot your password?
              </Link>{" "}
            </>
          )}
          <Link href="/sign-up" className="underline">
            Create an account
          </Link>
        </p>
      }
    />
  );
}

export function SignUpForm({ redirectTo, minLength }: { redirectTo: string; minLength: number }) {
  return (
    <AuthForm
      title="Create your account"
      description={`Use at least ${minLength} characters for your password.`}
      endpoint="/api/auth/sign-up"
      fields={[EMAIL_FIELD, { name: "password", label: "Password", type: "password", autoComplete: "new-password" }]}
      submitLabel="Create account"
      redirectTo={redirectTo}
      footer={
        <p className="text-sm text-muted-foreground">
          <Link href="/sign-in" className="underline">
            I already have an account
          </Link>
        </p>
      }
    />
  );
}

export function ForgotPasswordForm() {
  return (
    <AuthForm
      title="Reset your password"
      description="We will send a reset link if an account exists for this email."
      endpoint="/api/auth/forgot-password"
      fields={[EMAIL_FIELD]}
      submitLabel="Send reset link"
      successMessage="If an account exists for that email, a reset link is on its way."
    />
  );
}

export function ResetPasswordForm({ token, minLength }: { token: string; minLength: number }) {
  return (
    <AuthForm
      title="Choose a new password"
      description={`Use at least ${minLength} characters.`}
      endpoint="/api/auth/reset-password"
      fields={[{ name: "password", label: "New password", type: "password", autoComplete: "new-password" }]}
      submitLabel="Update password"
      extraBody={{ token }}
      successMessage="Your password has been updated. You can sign in now."
      footer={
        <p className="text-sm text-muted-foreground">
          <Link href="/sign-in" className="underline">
            Go to sign in
          </Link>
        </p>
      }
    />
  );
}
