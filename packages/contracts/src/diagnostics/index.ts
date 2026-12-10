import { z } from "zod";

export const DIAGNOSTIC_HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"] as const;
const MAX_PATH_CHARS = 2_000;
const MAX_REQUEST_BODY_CHARS = 20_000;
const MAX_CONTENT_TYPE_CHARS = 100;

export const AppHttpRequestArgsSchema = z.object({
  method: z.enum(DIAGNOSTIC_HTTP_METHODS).default("GET"),
  path: z.string().min(1).max(MAX_PATH_CHARS).describe("A path on the running app, like /api/todos"),
  body: z.string().max(MAX_REQUEST_BODY_CHARS).optional(),
  contentType: z.string().max(MAX_CONTENT_TYPE_CHARS).optional(),
});

export const NoDiagnosticArgsSchema = z.object({});

export type AppHttpRequestArgs = z.infer<typeof AppHttpRequestArgsSchema>;
