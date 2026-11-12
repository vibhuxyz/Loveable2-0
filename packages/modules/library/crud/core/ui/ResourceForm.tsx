"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { API_BASE_PATH } from "../constants";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { FieldDescriptor, ResourceDescriptor } from "../describe";
import { FieldInput, type FieldValue } from "./FieldInput";

type FormValues = Record<string, FieldValue>;

const LOCAL_DATETIME_LENGTH = 16;

function toFormValue(field: FieldDescriptor, value: unknown): FieldValue {
  if (field.type === "Boolean") return value === true;
  if (value === null || value === undefined) return "";
  if (field.type === "DateTime" && typeof value === "string") {
    const date = new Date(value);
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, LOCAL_DATETIME_LENGTH);
  }
  return String(value);
}

function toRequestValue(field: FieldDescriptor, value: FieldValue): unknown {
  if (field.type === "Boolean") return value === true;
  if (value === "") return undefined;
  if (field.type === "Int") return Number(value);
  if (field.type === "DateTime") return new Date(String(value)).toISOString();
  return value;
}

export function ResourceForm({ resource, recordId }: { resource: ResourceDescriptor; recordId?: string }) {
  const router = useRouter();
  const [values, setValues] = useState<FormValues>({});
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [isLoading, setIsLoading] = useState(recordId !== undefined);

  useEffect(() => {
    if (!recordId) return;
    const controller = new AbortController();
    fetch(`${API_BASE_PATH}/${resource.key}/${recordId}`, { signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json()) as { item?: Record<string, unknown>; error?: { message?: string } };
        if (!response.ok || !body.item) throw new Error(body.error?.message ?? "Could not load this record");
        const item = body.item;
        setValues(Object.fromEntries(resource.formFields.map((field) => [field.name, toFormValue(field, item[field.name])])));
        setIsLoading(false);
      })
      .catch((failure: unknown) => {
        if (failure instanceof DOMException && failure.name === "AbortError") return;
        setError(failure instanceof Error ? failure.message : "Could not load this record");
        setIsLoading(false);
      });
    return () => controller.abort();
  }, [recordId, resource]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setError(null);
    const body = Object.fromEntries(resource.formFields.flatMap((field) => {
      const value = toRequestValue(field, values[field.name] ?? "");
      return value === undefined ? [] : [[field.name, value]];
    }));
    const response = await fetch(recordId ? `${API_BASE_PATH}/${resource.key}/${recordId}` : `${API_BASE_PATH}/${resource.key}`, {
      method: recordId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) {
      router.push(`/admin/${resource.key}`);
      router.refresh();
      return;
    }
    setError(((await response.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message ?? "Could not save this record");
    setIsPending(false);
  }

  return (
    <section className="mx-auto w-full max-w-xl p-6">
      <Card className="rounded-3xl">
        <CardHeader>
          <CardTitle role="heading" aria-level={1} className="text-3xl font-semibold tracking-tight">
            {recordId ? `Edit ${resource.singularLabel}` : `New ${resource.singularLabel}`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-5">
            {isLoading ? (
              <div className="flex flex-col gap-4" aria-busy="true">
                {resource.formFields.map((field) => (
                  <Skeleton key={field.name} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              resource.formFields.map((field) => (
                <FieldInput key={field.name} field={field} value={values[field.name] ?? (field.type === "Boolean" ? false : "")} onChange={(value) => setValues({ ...values, [field.name]: value })} />
              ))
            )}
            {error && (
              <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="flex items-center justify-between gap-4">
              <Button asChild variant="ghost">
                <Link href={`/admin/${resource.key}`}>Cancel</Link>
              </Button>
              <Button type="submit" size="lg" isLoading={isPending} disabled={isLoading}>
                Save
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
