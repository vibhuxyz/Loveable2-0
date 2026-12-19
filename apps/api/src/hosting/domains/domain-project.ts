import type { PlanId } from "@repo/contracts";
import { prisma } from "@repo/db";
import { resolveVercelCredentials, type VercelCredentials } from "../../vercel";
import { domainFailure, type DomainResult } from "./types";

export interface DomainProject {
  readonly id: string;
  readonly vercelProjectId: string;
  readonly plan: PlanId;
  readonly credentials: VercelCredentials;
}

export async function loadDomainProject(projectId: string, userId: string): Promise<DomainResult<DomainProject>> {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId },
    select: { id: true, userId: true, hostingMode: true, vercelProjectId: true, user: { select: { plan: true } } },
  });
  if (!project) return domainFailure(404, "NOT_FOUND", "Project not found.");
  if (project.hostingMode === "BYO") {
    return domainFailure(422, "BYO_DOMAINS", "This app deploys to your own Vercel account. Add domains in Vercel.");
  }
  if (!project.vercelProjectId) return domainFailure(422, "NOT_DEPLOYED", "Deploy the site once before adding a domain.");

  const credentials = await resolveVercelCredentials(project);
  if (!credentials.ok) return domainFailure(503, credentials.code, credentials.message);
  return {
    ok: true,
    value: { id: project.id, vercelProjectId: project.vercelProjectId, plan: project.user.plan, credentials: credentials.credentials },
  };
}
