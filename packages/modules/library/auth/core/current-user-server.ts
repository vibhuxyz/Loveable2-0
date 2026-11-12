import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME } from "./constants";
import { findSessionUser } from "./services";
import type { AuthUser } from "./types";

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  return token ? findSessionUser(token) : null;
}
