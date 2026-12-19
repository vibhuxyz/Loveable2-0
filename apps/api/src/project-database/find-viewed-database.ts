import { prisma } from "@repo/db";

export async function findViewedDatabase(projectId: string) {
  const development = await prisma.projectDatabase.findFirst({ where: { projectId, environment: "DEVELOPMENT" } });
  if (development) return development;
  return prisma.projectDatabase.findFirst({ where: { projectId }, orderBy: { createdAt: "desc" } });
}
