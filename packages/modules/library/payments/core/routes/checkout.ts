import { HttpError, assertSameOrigin, handle, jsonResponse, readJson, requireUser } from "@/modules/auth/core";
import { IDEMPOTENCY_KEY_PATTERN } from "../constants";
import { createCheckout } from "../services";
import { CheckoutInputSchema } from "./schemas";

export const POST = handle(async (request) => {
  assertSameOrigin(request);
  const user = await requireUser(request);
  const idempotencyKey = request.headers.get("idempotency-key") ?? "";
  if (!IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey)) throw new HttpError(400, "INVALID_IDEMPOTENCY_KEY", "Send an Idempotency-Key header of 8 to 128 letters, digits, dots, dashes or colons");
  const input = await readJson(request, CheckoutInputSchema);
  return jsonResponse({ checkout: await createCheckout(user, { ...input, idempotencyKey }) }, { status: 201 });
});
