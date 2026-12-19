import { vercelErrorMessage, vercelFetch, vercelUrl } from "./api-client";
import type { VercelCredentials } from "./types";

export type ControlResult = { ok: true } | { ok: false; message: string };

async function postControl(credentials: VercelCredentials, vercelProjectId: string, action: "pause" | "unpause"): Promise<ControlResult> {
  const url = vercelUrl(`/v1/projects/${encodeURIComponent(vercelProjectId)}/${action}`, credentials.teamId);
  const response = await vercelFetch(credentials, url, { method: "POST" });
  if (response.ok) return { ok: true };
  return { ok: false, message: await vercelErrorMessage(response, `Vercel ${action} failed for ${vercelProjectId}`) };
}

export function pauseVercelProject(credentials: VercelCredentials, vercelProjectId: string): Promise<ControlResult> {
  return postControl(credentials, vercelProjectId, "pause");
}

export function unpauseVercelProject(credentials: VercelCredentials, vercelProjectId: string): Promise<ControlResult> {
  return postControl(credentials, vercelProjectId, "unpause");
}
