export const HTTP_CONTRACT_SOURCE = `import type { z } from "zod";

export type ApiError = { code: string; message: string; details?: unknown };
export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: ApiError };
export type ApiMethod = "GET" | "POST" | "PATCH" | "DELETE";

type RequestOptions = { method?: ApiMethod; body?: unknown; signal?: AbortSignal };

const NO_CONTENT = 204;

function isApiError(value: unknown): value is ApiError {
  return typeof value === "object" && value !== null && "code" in value && "message" in value;
}

function errorOf(payload: unknown, response: Response): ApiError {
  const error = typeof payload === "object" && payload !== null && "error" in payload ? payload.error : undefined;
  if (isApiError(error)) return error;
  return { code: \`HTTP_\${response.status}\`, message: response.statusText || "Request failed" };
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const hasBody = options.body !== undefined;
  return fetch(path, {
    method: options.method ?? "GET",
    headers: hasBody ? { "content-type": "application/json" } : undefined,
    body: hasBody ? JSON.stringify(options.body) : undefined,
    credentials: "same-origin",
    signal: options.signal,
  });
}

async function payloadOf(response: Response): Promise<unknown> {
  const isJson = response.headers.get("content-type")?.includes("application/json") ?? false;
  return isJson ? response.json() : null;
}

export async function requestJson<T>(path: string, schema: z.ZodType<T>, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const response = await send(path, options);
  const payload = await payloadOf(response);
  if (!response.ok) return { ok: false, status: response.status, error: errorOf(payload, response) };
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, status: response.status, error: { code: "INVALID_RESPONSE", message: \`Unexpected response from \${path}\` } };
  }
  return { ok: true, data: parsed.data };
}

export async function requestEmpty(path: string, options: RequestOptions = {}): Promise<ApiResult<null>> {
  const response = await send(path, options);
  if (response.ok || response.status === NO_CONTENT) return { ok: true, data: null };
  return { ok: false, status: response.status, error: errorOf(await payloadOf(response), response) };
}
`;
