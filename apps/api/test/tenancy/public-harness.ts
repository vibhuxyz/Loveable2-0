import express from "express";
import { authRouter } from "../../src/routes/auth";
import { creditsRouter } from "../../src/routes/credits";
import { integrationRuntimeRouter, saveIntegrationRawBody } from "../../src/routes/integrations/runtime";
import { previewRouter } from "../../src/routes/preview";
import { vercelCallbackRouter } from "../../src/routes/vercel";

const DEFAULT_TIMEOUT_MS = 5_000;

export function buildPublicApp(): express.Express {
  const app = express();
  app.use(express.json({ verify: (req, _res, buffer) => saveIntegrationRawBody(req, buffer) }));
  app.use(authRouter);
  app.use(creditsRouter);
  app.use(vercelCallbackRouter);
  app.use(integrationRuntimeRouter);
  app.use(previewRouter);
  return app;
}

export interface HttpResult {
  readonly status: number;
  readonly body: string;
}

export async function send(
  baseUrl: string,
  input: { readonly method: string; readonly path: string; readonly headers?: Record<string, string>; readonly body?: unknown; readonly timeoutMs?: number },
): Promise<HttpResult> {
  const response = await fetch(`${baseUrl}${input.path}`, {
    method: input.method,
    headers: { "content-type": "application/json", ...input.headers },
    ...(input.body === undefined || input.method === "GET" ? {} : { body: JSON.stringify(input.body) }),
    signal: AbortSignal.timeout(input.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    redirect: "manual",
  });
  return { status: response.status, body: (await response.text()).slice(0, 400) };
}
