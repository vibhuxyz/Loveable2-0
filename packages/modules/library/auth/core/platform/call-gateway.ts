import type { z } from "zod";
import { HttpError } from "../http";
import { log } from "../log";
import { gatewayEnv } from "./env";

const GATEWAY_TIMEOUT_MS = 20_000;

export async function callGateway<Schema extends z.ZodType>(path: string, body: unknown, schema: Schema, idempotencyKey?: string): Promise<z.output<Schema>> {
  const { apiUrl, integrationToken } = gatewayEnv();
  let response: Response;
  try {
    response = await fetch(`${apiUrl}/v1/integrations/${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${integrationToken}`, "Content-Type": "application/json", ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
    });
  } catch (error) {
    log("error", "platform gateway unreachable", { path, error: error instanceof Error ? error.message : String(error) });
    throw new HttpError(502, "GATEWAY_UNAVAILABLE", "The platform service could not be reached");
  }
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    log("warn", "platform gateway rejected a request", { path, status: response.status });
    throw new HttpError(502, "GATEWAY_REJECTED", "The platform service did not accept the request");
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) throw new HttpError(502, "GATEWAY_INVALID_RESPONSE", "The platform service answered in an unexpected way");
  return parsed.data;
}
