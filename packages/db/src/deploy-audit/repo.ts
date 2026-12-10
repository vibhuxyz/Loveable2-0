import { prisma } from "../lib/prisma";

export interface DeployAuditEntry {
  readonly projectId: string;
  readonly userId: string;
  readonly commitSha: string;
  readonly verdict: "unchecked" | "unknown";
  readonly reason: string;
}

export async function recordDeployAudit(entry: DeployAuditEntry): Promise<void> {
  await prisma.deployAudit.create({ data: { ...entry } });
}
