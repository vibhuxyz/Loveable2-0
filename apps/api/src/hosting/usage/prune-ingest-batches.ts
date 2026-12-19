import { prisma } from "@repo/db";

const BATCH_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

export async function pruneIngestBatches(now: Date): Promise<number> {
  const cutoff = new Date(now.getTime() - BATCH_RETENTION_MS);
  const deleted = await prisma.usageIngestBatch.deleteMany({ where: { createdAt: { lt: cutoff } } });
  return deleted.count;
}
