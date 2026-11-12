import { RATE_LIMITS } from "../constants";
import { assertSameOrigin, clientIp, handle, jsonResponse, readJson, sessionCookie } from "../http";
import { enforceRateLimit } from "../security";
import { createSession, signUp } from "../services";
import { SignUpInputSchema } from "./schemas";

export const POST = handle(async (request) => {
  assertSameOrigin(request);
  await enforceRateLimit(`signup:${clientIp(request)}`, RATE_LIMITS.signUp);
  const user = await signUp(await readJson(request, SignUpInputSchema));
  const session = await createSession(user.id);
  return jsonResponse({ user }, { status: 201, headers: { "Set-Cookie": sessionCookie(session.token, session.maxAgeSeconds) } });
});
