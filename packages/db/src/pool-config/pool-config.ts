import { z } from "zod";

const DEFAULT_CONNECT_TIMEOUT_MS = 10_000;
const DEFAULT_QUERY_TIMEOUT_MS = 120_000;
const DEFAULT_IDLE_TX_TIMEOUT_MS = 60_000;

const timeoutMs = (fallback: number) => z.coerce.number().int().positive().default(fallback);

const PoolEnvSchema = z.object({
  DB_CONNECT_TIMEOUT_MS: timeoutMs(DEFAULT_CONNECT_TIMEOUT_MS),
  DB_QUERY_TIMEOUT_MS: timeoutMs(DEFAULT_QUERY_TIMEOUT_MS),
  DB_IDLE_TX_TIMEOUT_MS: timeoutMs(DEFAULT_IDLE_TX_TIMEOUT_MS),
});

export interface PoolTimeouts {
  readonly connectionTimeoutMillis: number;
  readonly query_timeout: number;
  readonly idle_in_transaction_session_timeout: number;
}

export function poolTimeouts(env: Readonly<Record<string, string | undefined>>): PoolTimeouts {
  const parsed = PoolEnvSchema.safeParse(env);
  if (!parsed.success) throw new Error(`Invalid database timeout settings: ${parsed.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`).join("; ")}`);
  return {
    connectionTimeoutMillis: parsed.data.DB_CONNECT_TIMEOUT_MS,
    query_timeout: parsed.data.DB_QUERY_TIMEOUT_MS,
    idle_in_transaction_session_timeout: parsed.data.DB_IDLE_TX_TIMEOUT_MS,
  };
}
