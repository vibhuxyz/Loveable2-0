"use client";

import { useState } from "react";

export type AuthFormState =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "failed"; message: string }
  | { status: "done" };

interface ErrorBody {
  error?: { message?: string };
}

async function readErrorMessage(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as ErrorBody | null;
  return body?.error?.message ?? `The request failed (${response.status})`;
}

export function useAuthForm(endpoint: string): { state: AuthFormState; submit: (body: Record<string, string>) => Promise<boolean> } {
  const [state, setState] = useState<AuthFormState>({ status: "idle" });
  async function submit(body: Record<string, string>): Promise<boolean> {
    setState({ status: "pending" });
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) {
        setState({ status: "failed", message: await readErrorMessage(response) });
        return false;
      }
      setState({ status: "done" });
      return true;
    } catch {
      setState({ status: "failed", message: "Could not reach the server. Check your connection and try again." });
      return false;
    }
  }
  return { state, submit };
}
