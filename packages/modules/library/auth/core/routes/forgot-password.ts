import { RATE_LIMITS } from "../constants";
import { assertSameOrigin, clientIp, handle, HttpError, jsonResponse, readJson } from "../http";
import { enforceRateLimit } from "../security";
import { requestPasswordReset } from "../services";
import { authConfig } from "../settings";
import { ForgotPasswordInputSchema } from "./schemas";

export const POST = handle(async (request) => {
  assertSameOrigin(request);
  if (!authConfig.passwordReset) throw new HttpError(404, "FEATURE_DISABLED", "Password reset is turned off");
  await enforceRateLimit(`reset:${clientIp(request)}`, RATE_LIMITS.passwordReset);
  const { email } = await readJson(request, ForgotPasswordInputSchema);
  await requestPasswordReset(email);
  return jsonResponse({ ok: true }, { status: 202 });
});
