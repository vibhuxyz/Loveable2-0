"use client";

import { KeyRound, LogIn, MailCheck, UserPlus, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { IconField } from "./IconField";
import { useAuthForm } from "./use-auth-form";

export const AUTH_ICONS = { "sign-in": LogIn, "sign-up": UserPlus, forgot: MailCheck, reset: KeyRound } as const satisfies Record<string, LucideIcon>;

export interface AuthField {
  readonly name: string;
  readonly label: string;
  readonly type: "email" | "password";
  readonly autoComplete: string;
}

export interface AuthFormProps {
  readonly icon: keyof typeof AUTH_ICONS;
  readonly title: string;
  readonly description: string;
  readonly endpoint: string;
  readonly fields: readonly AuthField[];
  readonly submitLabel: string;
  readonly extraBody?: Record<string, string>;
  readonly redirectTo?: string;
  readonly successMessage?: string;
  readonly aboveButton?: ReactNode;
  readonly footer?: ReactNode;
}

export function AuthForm(props: AuthFormProps) {
  const { icon, title, description, endpoint, fields, submitLabel, extraBody = {}, redirectTo, successMessage, aboveButton, footer } = props;
  const router = useRouter();
  const { state, submit } = useAuthForm(endpoint);
  const [values, setValues] = useState<Record<string, string>>({});
  const Icon = AUTH_ICONS[icon];
  const isPending = state.status === "pending";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const isDone = await submit({ ...extraBody, ...values });
    if (isDone && redirectTo) {
      router.push(redirectTo);
      router.refresh();
    }
  }

  return (
    <div className="w-full max-w-md rounded-3xl bg-card/85 p-8 shadow-xl ring-1 ring-border backdrop-blur-md motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500 sm:p-10">
      <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-card text-foreground shadow-md ring-1 ring-border">
        <Icon aria-hidden="true" className="size-7" />
      </div>
      <h1 className="mt-6 text-center text-3xl font-semibold tracking-tight text-foreground">{title}</h1>
      <p className="mx-auto mt-2 max-w-xs text-center text-base text-muted-foreground">{description}</p>
      {state.status === "done" && successMessage ? (
        <p role="status" className="mt-8 rounded-2xl bg-muted p-4 text-center text-foreground">
          {successMessage}
        </p>
      ) : (
        <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4">
          {fields.map((field) => (
            <IconField
              key={field.name}
              {...field}
              value={values[field.name] ?? ""}
              onChange={(value) => setValues({ ...values, [field.name]: value })}
            />
          ))}
          {aboveButton}
          {state.status === "failed" && (
            <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {state.message}
            </p>
          )}
          <button
            type="submit"
            disabled={isPending}
            className="mt-1 h-14 w-full rounded-2xl bg-foreground text-base font-medium text-background shadow-md transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? "Please wait…" : submitLabel}
          </button>
        </form>
      )}
      {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
    </div>
  );
}
