import { SESSION_COOKIE_NAME } from "./constants";
import { HttpError, readCookie } from "./http";
import { findSessionUser } from "./services";
import type { AuthUser } from "./types";

export async function getUserFromRequest(request: Request): Promise<AuthUser | null> {
  const token = readCookie(request, SESSION_COOKIE_NAME);
  return token ? findSessionUser(token) : null;
}

export async function requireUser(request: Request): Promise<AuthUser> {
  const user = await getUserFromRequest(request);
  if (!user) throw new HttpError(401, "UNAUTHENTICATED", "Sign in to continue");
  return user;
}
