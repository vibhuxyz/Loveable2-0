import type { z } from "zod";
import { HttpError, log } from "@/modules/auth/core";
import { GATEWAY_TIMEOUT_MS } from "../constants";
import { gatewayEnv } from "../env";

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
    log("error", "payment gateway unreachable", { path, error: error instanceof Error ? error.message : String(error) });
    throw new HttpError(502, "PAYMENT_GATEWAY_UNAVAILABLE", "The payment service could not be reached");
  }
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    log("warn", "payment gateway rejected a request", { path, status: response.status });
    throw new HttpError(502, "PAYMENT_GATEWAY_REJECTED", "The payment service did not accept the request");
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) throw new HttpError(502, "PAYMENT_GATEWAY_INVALID_RESPONSE", "The payment service answered in an unexpected way");
  return parsed.data;
}
