import { AUTH_PATHS } from "../constants";

const SAME_ORIGIN_PATH = /^\/(?![/\\])[^\\\s]*$/;

export function safeReturnPath(value: unknown): string | undefined {
  if (typeof value !== "string" || !SAME_ORIGIN_PATH.test(value)) return undefined;
  const isAuthPath = Object.values(AUTH_PATHS).some((path) => value.startsWith(path));
  return isAuthPath ? undefined : value;
}
