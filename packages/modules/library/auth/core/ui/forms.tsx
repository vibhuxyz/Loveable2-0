"use client";

import Link from "next/link";
import { AuthForm } from "./AuthForm";

const EMAIL_FIELD = { name: "email", label: "Email", type: "email", autoComplete: "email" } as const;
const LINK_CLASS = "font-medium text-foreground underline-offset-4 hover:underline";

export function SignInForm({ redirectTo, canResetPassword }: { redirectTo: string; canResetPassword: boolean }) {
  return (
    <AuthForm
      icon="sign-in"
      title="Sign in with email"
      description="Welcome back. Enter your details to continue."
      endpoint="/api/auth/sign-in"
      fields={[EMAIL_FIELD, { name: "password", label: "Password", type: "password", autoComplete: "current-password" }]}
      submitLabel="Get started"
      redirectTo={redirectTo}
      aboveButton={
        canResetPassword ? (
          <div className="-mt-2 text-right text-sm">
            <Link href="/forgot-password" className={LINK_CLASS}>
              Forgot password?
            </Link>
          </div>
        ) : undefined
      }
      footer={
        <>
          New here?{" "}
          <Link href="/sign-up" className={LINK_CLASS}>
            Create an account
          </Link>
        </>
      }
    />
  );
}

export function SignUpForm({ redirectTo, minLength }: { redirectTo: string; minLength: number }) {
  return (
    <AuthForm
      icon="sign-up"
      title="Create your account"
      description={`Use at least ${minLength} characters for your password.`}
      endpoint="/api/auth/sign-up"
      fields={[EMAIL_FIELD, { name: "password", label: "Password", type: "password", autoComplete: "new-password" }]}
      submitLabel="Create account"
      redirectTo={redirectTo}
      footer={
        <>
          Already have an account?{" "}
          <Link href="/sign-in" className={LINK_CLASS}>
            Sign in
          </Link>
        </>
      }
    />
  );
}

export function ForgotPasswordForm() {
  return (
    <AuthForm
      icon="forgot"
      title="Reset your password"
      description="We will send a reset link if an account exists for this email."
      endpoint="/api/auth/forgot-password"
      fields={[EMAIL_FIELD]}
      submitLabel="Send reset link"
      successMessage="If an account exists for that email, a reset link is on its way."
      footer={
        <Link href="/sign-in" className={LINK_CLASS}>
          Back to sign in
        </Link>
      }
    />
  );
}

export function ResetPasswordForm({ token, minLength }: { token: string; minLength: number }) {
  return (
    <AuthForm
      icon="reset"
      title="Choose a new password"
      description={`Use at least ${minLength} characters.`}
      endpoint="/api/auth/reset-password"
      fields={[{ name: "password", label: "New password", type: "password", autoComplete: "new-password" }]}
      submitLabel="Update password"
      extraBody={{ token }}
      successMessage="Your password has been updated. You can sign in now."
      footer={
        <Link href="/sign-in" className={LINK_CLASS}>
          Go to sign in
        </Link>
      }
    />
  );
}
