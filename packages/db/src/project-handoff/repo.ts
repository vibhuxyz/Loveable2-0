import type { StoredVerdictKind } from "@repo/contracts";
import { prisma } from "../lib/prisma";

export interface AgentHandoff {
  readonly projectId: string;
  readonly sessionId: string;
  readonly jobId: string;
  readonly verdict: StoredVerdictKind;
  readonly content: string;
}

export interface LegacyHandoff {
  readonly projectId: string;
  readonly sessionId: string;
  readonly content: string;
}

export interface StoredHandoff {
  readonly content: string;
  readonly verdict: string;
  readonly source: string;
  readonly createdAt: Date;
}

export async function saveAgentHandoff(handoff: AgentHandoff): Promise<void> {
  await prisma.projectHandoff.upsert({
    where: { jobId: handoff.jobId },
    create: { ...handoff, source: "agent" },
    update: { content: handoff.content, verdict: handoff.verdict },
  });
}

export async function importLegacyHandoff(handoff: LegacyHandoff): Promise<void> {
  await prisma.projectHandoff.create({ data: { ...handoff, source: "legacy-file", verdict: "legacy" } });
}

export function latestProjectHandoff(projectId: string): Promise<StoredHandoff | null> {
  return prisma.projectHandoff.findFirst({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    select: { content: true, verdict: true, source: true, createdAt: true },
  });
}
