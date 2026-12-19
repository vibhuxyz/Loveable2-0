import type { Project } from "@repo/db";
import { productionAlias, resolveVercelCredentials, vercelFetch, vercelUrl } from "../../vercel";
import { deployFailure, type DeployFailure } from "./types";

const HEALTH_CHECK_TIMEOUT_MS = 3_000;

type HealthStatus = "ok" | "unhealthy" | "pending";

export interface DeploymentStatus {
  readonly ok: true;
  readonly id: string;
  readonly url: string;
  readonly aliasUrl: string | null;
  readonly readyState: string;
  readonly errorMessage: string | null;
  readonly healthStatus: HealthStatus;
}

interface VercelDeployment {
  url: string;
  readyState: string;
  alias?: string[];
  errorMessage?: string;
}

async function checkHealth(deploymentUrl: string): Promise<HealthStatus> {
  try {
    const response = await fetch(`https://${deploymentUrl}/api/health`, { signal: AbortSignal.timeout(HEALTH_CHECK_TIMEOUT_MS) });
    return response.ok ? "ok" : "unhealthy";
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error instanceof TypeError)) return "unhealthy";
    throw error;
  }
}

export async function deploymentStatus(
  project: Pick<Project, "userId" | "hostingMode" | "vercelProjectId">,
  deploymentId: string,
): Promise<DeploymentStatus | DeployFailure> {
  const credentials = await resolveVercelCredentials(project);
  if (!credentials.ok) return deployFailure(400, credentials.code, credentials.message);

  const url = vercelUrl(`/v13/deployments/${encodeURIComponent(deploymentId)}`, credentials.credentials.teamId);
  const response = await vercelFetch(credentials.credentials, url);
  if (!response.ok) return deployFailure(502, "VERCEL_STATUS_FAILED", `Could not read deployment status (${response.status}).`);

  const deployment = (await response.json()) as VercelDeployment;
  const [alias, healthStatus] = await Promise.all([
    productionAlias({ deploymentAliases: deployment.alias, vercelProjectId: project.vercelProjectId, credentials: credentials.credentials }),
    deployment.readyState === "READY" ? checkHealth(deployment.url) : Promise.resolve<HealthStatus>("pending"),
  ]);
  return {
    ok: true,
    id: deploymentId,
    url: `https://${deployment.url}`,
    aliasUrl: alias ? `https://${alias}` : null,
    readyState: deployment.readyState,
    errorMessage: deployment.errorMessage ?? null,
    healthStatus,
  };
}
