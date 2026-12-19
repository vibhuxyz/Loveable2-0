import type { VercelCredentials } from "./types";

const VERCEL_API_ORIGIN = "https://api.vercel.com";
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_ERROR_BODY_CHARS = 300;

export function vercelUrl(path: string, teamId: string | null): URL {
  const url = new URL(path, VERCEL_API_ORIGIN);
  if (teamId) url.searchParams.set("teamId", teamId);
  return url;
}

export interface VercelRequest {
  readonly method?: "GET" | "POST" | "PATCH" | "DELETE";
  readonly body?: unknown;
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
}

export function vercelFetch(
  credentials: VercelCredentials,
  url: URL,
  request: VercelRequest = {},
): Promise<Response> {
  const timeout = AbortSignal.timeout(request.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const hasBody = request.body !== undefined;
  return fetch(url, {
    method: request.method ?? "GET",
    signal: request.signal ? AbortSignal.any([request.signal, timeout]) : timeout,
    headers: {
      Authorization: `Bearer ${credentials.accessToken}`,
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
    },
    ...(hasBody ? { body: JSON.stringify(request.body) } : {}),
  });
}

export async function vercelErrorMessage(response: Response, fallback: string): Promise<string> {
  const body = await response.text();
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } };
    if (parsed.error?.message) return `Vercel: ${parsed.error.message}`;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  return body ? `${fallback} (${response.status}): ${body.slice(0, MAX_ERROR_BODY_CHARS)}` : `${fallback} (${response.status})`;
}
