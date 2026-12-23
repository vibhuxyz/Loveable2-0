const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 500;

export interface RetryTransientOptions {
  readonly onRetry: (attempt: number, error: unknown) => void;
  readonly delayMs?: number;
}

function isTransient(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.name === "TimeoutError" || ("code" in error && error.code === "ECONNRESET");
}

function backoffMs(baseMs: number, attempt: number): number {
  return baseMs * 2 ** (attempt - 1) * (1 + Math.random());
}

export async function retryTransient<T>(run: () => Promise<T>, options: RetryTransientOptions): Promise<T> {
  for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if (!isTransient(error)) throw error;
      options.onRetry(attempt, error);
      await Bun.sleep(backoffMs(options.delayMs ?? BASE_DELAY_MS, attempt));
    }
  }
  return run();
}
