import { templateNeedsDatabase } from "@repo/contracts";
import {
  ensureAuthSecret,
  getProjectRuntimeMongoUri,
  prisma,
  provisionProjectDatabase,
  resolveProjectRuntimeEnvVars,
} from "@repo/db";

interface EnvProject {
  readonly id: string;
  readonly templateId: string;
}

async function hasActiveDatabase(projectId: string): Promise<boolean> {
  const database = await prisma.projectDatabase.findFirst({
    where: { projectId, status: { not: "PENDING_DELETE" } },
    select: { id: true },
  });
  return database !== null;
}

export async function buildDeployEnv(project: EnvProject, actorUserId: string): Promise<Record<string, string>> {
  await ensureAuthSecret(project.id, ["production"]);
  const [resolvedEnv, hasDatabase] = await Promise.all([
    resolveProjectRuntimeEnvVars({ projectId: project.id, environment: "production" }),
    hasActiveDatabase(project.id),
  ]);
  const usesOwnDatabase = Boolean(resolvedEnv.MONGODB_URI);
  if (!templateNeedsDatabase(project.templateId) || !hasDatabase || usesOwnDatabase) return { ...resolvedEnv };

  await provisionProjectDatabase({ projectId: project.id, environment: "production", actorUserId });
  const mongoUri = await getProjectRuntimeMongoUri({ projectId: project.id, environment: "production" });
  return { ...resolvedEnv, MONGODB_URI: mongoUri };
}
