import { HttpError } from "./errors";

export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(body), { ...init, headers });
}

export function errorResponse(error: HttpError, requestId: string): Response {
  const body = { error: { code: error.code, message: error.message, details: error.details ?? {}, requestId } };
  return jsonResponse(body, { status: error.status, headers: error.headers ?? {} });
}
