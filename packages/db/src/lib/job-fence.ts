import type { Prisma } from "../../generated/prisma/client";
import { prisma } from "./prisma";

export class StaleLeaseError extends Error {
  constructor(readonly jobId: string, readonly fencingToken: number) {
    super(`Job ${jobId} no longer belongs to fencing token ${fencingToken}`);
    this.name = "StaleLeaseError";
  }
}

export interface JobFenceRef {
  readonly jobId: string;
  readonly fencingToken: number;
}

export async function isFenceCurrent(fence: JobFenceRef): Promise<boolean> {
  const row = await prisma.job.findFirst({ where: { id: fence.jobId, fencingToken: fence.fencingToken }, select: { id: true } });
  return row !== null;
}

export async function assertFenceCurrent(fence: JobFenceRef): Promise<void> {
  if (!(await isFenceCurrent(fence))) throw new StaleLeaseError(fence.jobId, fence.fencingToken);
}

// The job row is share-locked for the whole transaction. A takeover (which
// updates that row) must wait for this transaction to finish, so a write made
// inside it can never land after the token has moved on.
export async function withJobFence<T>(fence: JobFenceRef, work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Job" WHERE id = ${fence.jobId} AND "fencingToken" = ${fence.fencingToken} FOR SHARE
    `;
    if (rows.length === 0) throw new StaleLeaseError(fence.jobId, fence.fencingToken);
    return work(tx);
  });
}
