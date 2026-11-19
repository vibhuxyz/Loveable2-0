import type { ZodType } from "zod";
import { REQUEST_TIMEOUT_MS } from "./constants";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly method: string,
    readonly path: string,
    readonly body: string,
  ) {
    super(`${method} ${path} failed with ${status}: ${body.slice(0, 400)}`);
  }
}

export interface ApiClient {
  readonly baseUrl: string;
  readonly token: string | undefined;
  withToken(token: string): ApiClient;
  request<T>(input: { method: string; path: string; schema: ZodType<T>; body?: unknown }): Promise<T>;
}

export function createApiClient(baseUrl: string, token?: string): ApiClient {
  return {
    baseUrl,
    token,
    withToken: (next) => createApiClient(baseUrl, next),
    async request({ method, path, schema, body }) {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (token) headers.authorization = `Bearer ${token}`;
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const text = await response.text();
      if (!response.ok) throw new ApiError(response.status, method, path, text);
      return schema.parse(text.length > 0 ? JSON.parse(text) : {});
    },
  };
}
