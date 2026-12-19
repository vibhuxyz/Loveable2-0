import { vercelErrorMessage, vercelFetch, vercelUrl } from "../api-client";
import type { VercelCredentials } from "../types";

const DEPLOY_UPLOAD_TIMEOUT_MS = 120_000;
const NOT_FOUND = 404;

export interface DeploymentPayload {
  readonly name: string;
  readonly vercelProjectId: string | null;
  readonly files: unknown;
  readonly framework: "nextjs" | "vite";
  readonly env: Readonly<Record<string, string>>;
}

export interface CreatedDeployment {
  readonly id: string;
  readonly url: string;
  readonly readyState: string;
  readonly projectId?: string;
  readonly alias?: string[];
}

export type CreateDeploymentResult =
  | { ok: true; deployment: CreatedDeployment; isLinkLost: boolean }
  | { ok: false; status: number; message: string };

function postDeployment(credentials: VercelCredentials, payload: DeploymentPayload, vercelProjectId: string | null) {
  const url = vercelUrl("/v13/deployments", credentials.teamId);
  url.searchParams.set("forceNew", "1");
  url.searchParams.set("skipAutoDetectionConfirmation", "1");
  const hasEnv = Object.keys(payload.env).length > 0;
  return vercelFetch(credentials, url, {
    method: "POST",
    timeoutMs: DEPLOY_UPLOAD_TIMEOUT_MS,
    body: {
      name: payload.name,
      ...(vercelProjectId ? { project: vercelProjectId } : {}),
      files: payload.files,
      target: "production",
      projectSettings: { framework: payload.framework },
      ...(hasEnv ? { env: payload.env } : {}),
    },
  });
}

export async function createDeployment(
  credentials: VercelCredentials,
  payload: DeploymentPayload,
): Promise<CreateDeploymentResult> {
  const first = await postDeployment(credentials, payload, payload.vercelProjectId);
  const isLinkLost = !first.ok && first.status === NOT_FOUND && payload.vercelProjectId !== null;
  const response = isLinkLost ? await postDeployment(credentials, payload, null) : first;
  if (!response.ok) {
    return { ok: false, status: response.status, message: await vercelErrorMessage(response, "Vercel deploy failed") };
  }
  return { ok: true, deployment: (await response.json()) as CreatedDeployment, isLinkLost };
}
