export const ORIGIN = "http://localhost:3000";

let nextIp = 1;

export function freshIp(): string {
  nextIp += 1;
  return `10.0.${Math.floor(nextIp / 250)}.${nextIp % 250}`;
}

export interface CallOptions {
  readonly body?: unknown;
  readonly cookie?: string;
  readonly origin?: string | null;
  readonly ip?: string;
}

export function jsonRequest(path: string, method: "GET" | "POST", options: CallOptions = {}): Request {
  const headers = new Headers({ "content-type": "application/json", "x-forwarded-for": options.ip ?? freshIp() });
  if (options.origin !== null) headers.set("origin", options.origin ?? ORIGIN);
  if (options.cookie) headers.set("cookie", options.cookie);
  const body = options.body === undefined ? undefined : JSON.stringify(options.body);
  return new Request(`${ORIGIN}${path}`, { method, headers, body });
}

export function cookieFrom(response: Response): string {
  const header = response.headers.get("set-cookie") ?? "";
  return header.split(";")[0] ?? "";
}
