import { ZodError } from "zod";
import { ControllerError } from "./errors";
import type { FailureCode } from "./types";

const CLOSED_PATTERN = /target (page, context or browser )?has been closed|browser has been closed|connection closed/i;

export interface ClassifiedFailure {
  readonly code: FailureCode;
  readonly message: string;
}

export function classifyFailure(error: unknown): ClassifiedFailure {
  if (error instanceof ControllerError) return { code: error.code, message: error.message };
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    return { code: "failed", message: `The page returned unexpected data (${issue?.path.join(".") ?? "root"}: ${issue?.message ?? "invalid"})` };
  }
  if (error instanceof Error) {
    const firstLine = error.message.split("\n")[0] ?? error.message;
    if (error.name === "TimeoutError") return { code: "timeout", message: `Timed out: ${firstLine}` };
    if (CLOSED_PATTERN.test(error.message)) return { code: "closed", message: "The browser was closed" };
    return { code: "failed", message: firstLine.slice(0, 300) };
  }
  return { code: "failed", message: String(error).slice(0, 300) };
}

export async function withDeadline<T>(work: Promise<T>, deadlineMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new ControllerError("timeout", `${label} did not finish within ${deadlineMs}ms`)), deadlineMs);
  });
  try {
    return await Promise.race([work, expired]);
  } finally {
    clearTimeout(timer);
  }
}
