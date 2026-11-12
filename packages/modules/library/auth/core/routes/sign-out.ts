import { SESSION_COOKIE_NAME } from "../constants";
import { assertSameOrigin, clearedSessionCookie, handle, jsonResponse, readCookie } from "../http";
import { destroySession } from "../services";

export const POST = handle(async (request) => {
  assertSameOrigin(request);
  const token = readCookie(request, SESSION_COOKIE_NAME);
  if (token) await destroySession(token);
  return jsonResponse({ ok: true }, { headers: { "Set-Cookie": clearedSessionCookie() } });
});
