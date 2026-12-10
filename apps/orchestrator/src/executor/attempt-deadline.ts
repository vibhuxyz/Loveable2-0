import { MS_PER_MINUTE } from "./constants";

export interface DeadlineResult<T> {
  value: T;
  isTimedOut: boolean;
}

export async function withAttemptDeadline<T>(
  runSignal: AbortSignal,
  timeoutMs: number,
  run: (attemptSignal: AbortSignal) => Promise<T>,
): Promise<DeadlineResult<T>> {
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), timeoutMs);
  try {
    const value = await run(AbortSignal.any([runSignal, deadline.signal]));
    return { value, isTimedOut: deadline.signal.aborted && !runSignal.aborted };
  } finally {
    clearTimeout(timer);
  }
}

export function attemptTimeoutReason(timeoutMs: number): string {
  const limit = timeoutMs >= MS_PER_MINUTE ? `${Math.round(timeoutMs / MS_PER_MINUTE)} min` : `${timeoutMs} ms`;
  return `Attempt timed out after ${limit}`;
}
