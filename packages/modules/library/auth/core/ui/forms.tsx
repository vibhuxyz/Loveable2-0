"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AuthForm } from "./AuthForm";

const EMAIL_FIELD = { name: "email", label: "Email", type: "email", autoComplete: "email" } as const;
function TextLink({ href, children }: { href: string; children: string }) {
  return (
    <Button asChild variant="link" size="sm" className="h-auto p-0 font-medium text-foreground">
      <Link href={href}>{children}</Link>
    </Button>
  );
}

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
            <TextLink href="/forgot-password">Forgot password?</TextLink>
          </div>
        ) : undefined
      }
      footer={
        <>
          New here?{" "}
          <TextLink href="/sign-up">Create an account</TextLink>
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
          <TextLink href="/sign-in">Sign in</TextLink>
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
        <TextLink href="/sign-in">Back to sign in</TextLink>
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
        <TextLink href="/sign-in">Go to sign in</TextLink>
      }
    />
  );
}
