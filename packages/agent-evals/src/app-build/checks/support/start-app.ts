import { z } from "zod";
import type { ApiClient } from "../../api";
import { APP_READY_POLL_MS, APP_READY_TIMEOUT_MS, ERROR_PAGE_MARKERS } from "../constants";

const PreviewResponse = z.object({ devPort: z.number().int().positive() });

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function isServing(baseUrl: string): Promise<boolean> {
  try {
    const response = await fetch(baseUrl, { signal: AbortSignal.timeout(APP_READY_POLL_MS * 4) });
    const text = await response.text();
    return response.status === 200 && !ERROR_PAGE_MARKERS.some((marker) => text.includes(marker));
  } catch {
    return false;
  }
}

export type StartedApp = { readonly kind: "ready"; readonly baseUrl: string } | { readonly kind: "not-ready"; readonly baseUrl: string };

export async function startApp(client: ApiClient, sessionId: string): Promise<StartedApp> {
  const preview = await client.request({ method: "POST", path: `/session/${sessionId}/preview`, schema: PreviewResponse, body: {} });
  const baseUrl = `http://localhost:${preview.devPort}`;
  const deadline = Date.now() + APP_READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (await isServing(baseUrl)) return { kind: "ready", baseUrl };
    await sleep(APP_READY_POLL_MS);
  }
  return { kind: "not-ready", baseUrl };
}
