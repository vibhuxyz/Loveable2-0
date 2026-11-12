"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthForm } from "./use-auth-form";

export interface AuthField {
  readonly name: string;
  readonly label: string;
  readonly type: "email" | "password";
  readonly autoComplete: string;
}

export interface AuthFormProps {
  readonly title: string;
  readonly description: string;
  readonly endpoint: string;
  readonly fields: readonly AuthField[];
  readonly submitLabel: string;
  readonly extraBody?: Record<string, string>;
  readonly redirectTo?: string;
  readonly successMessage?: string;
  readonly footer?: ReactNode;
}

export function AuthForm({ title, description, endpoint, fields, submitLabel, extraBody = {}, redirectTo, successMessage, footer }: AuthFormProps) {
  const router = useRouter();
  const formId = useId();
  const { state, submit } = useAuthForm(endpoint);
  const [values, setValues] = useState<Record<string, string>>({});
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
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {state.status === "done" && successMessage ? (
          <p role="status">{successMessage}</p>
        ) : (
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            {fields.map((field) => (
              <div key={field.name} className="flex flex-col gap-2">
                <Label htmlFor={`${formId}-${field.name}`}>{field.label}</Label>
                <Input
                  id={`${formId}-${field.name}`}
                  name={field.name}
                  type={field.type}
                  autoComplete={field.autoComplete}
                  required
                  value={values[field.name] ?? ""}
                  onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}
                />
              </div>
            ))}
            {state.status === "failed" && (
              <p role="alert" className="text-sm text-destructive">
                {state.message}
              </p>
            )}
            <Button type="submit" disabled={isPending}>
              {isPending ? "Please wait…" : submitLabel}
            </Button>
            {footer}
          </form>
        )}
      </CardContent>
    </Card>
  );
}
