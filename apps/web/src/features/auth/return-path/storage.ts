import { safeReturnPath } from "./safe";

const STORAGE_KEY = "appwright:return-path";

export function rememberReturnPath(value: unknown): void {
  const path = safeReturnPath(value);
  if (path) window.sessionStorage.setItem(STORAGE_KEY, path);
  else window.sessionStorage.removeItem(STORAGE_KEY);
}

export function readReturnPath(): string | undefined {
  return safeReturnPath(window.sessionStorage.getItem(STORAGE_KEY));
}
