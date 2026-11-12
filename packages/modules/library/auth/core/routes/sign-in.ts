import { RATE_LIMITS } from "../constants";
import { assertSameOrigin, clientIp, handle, jsonResponse, readJson, sessionCookie } from "../http";
import { enforceRateLimit } from "../security";
import { createSession, signIn } from "../services";
import { SignInInputSchema } from "./schemas";

export const POST = handle(async (request) => {
  assertSameOrigin(request);
  const input = await readJson(request, SignInInputSchema);
  await enforceRateLimit(`signin:${clientIp(request)}:${input.email}`, RATE_LIMITS.signIn);
  const user = await signIn(input);
  const session = await createSession(user.id);
  return jsonResponse({ user }, { headers: { "Set-Cookie": sessionCookie(session.token, session.maxAgeSeconds) } });
});
