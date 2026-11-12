import { assertSameOrigin, handle, jsonResponse, readJson, requireUser } from "@/modules/auth/core";
import { verifyPayment } from "../services";
import { VerifyInputSchema } from "./schemas";

export const POST = handle(async (request) => {
  assertSameOrigin(request);
  const user = await requireUser(request);
  const order = await verifyPayment(user, await readJson(request, VerifyInputSchema));
  return jsonResponse({ order });
});
