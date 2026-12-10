import { decryptSecret, encryptSecret } from "../lib/crypto";
import { prisma } from "../lib/prisma";
import type { BeginResult, ConflictedMutation, MutationStart, MutationStatus, PendingMutation, SettledStatus, StoredMutation } from "@repo/contracts";

const STORED_FIELDS = { mutationKey: true, path: true, preVersion: true, postSha256: true, status: true } as const;
const RESTARTABLE: readonly MutationStatus[] = ["abandoned"];
const MAX_LISTED_CONFLICTS = 200;
const MS_PER_DAY = 86_400_000;
export const MUTATION_JOURNAL_TTL_DAYS = 7;

function stored(row: { mutationKey: string; path: string; preVersion: string; postSha256: string; status: string }): StoredMutation {
  return { ...row, status: row.status as MutationStatus };
}

export async function beginMutation(start: MutationStart): Promise<BeginResult> {
  const pendingContentEncrypted = encryptSecret(start.content);
  const existing = await prisma.toolMutation.findUnique({ where: { mutationKey: start.mutationKey }, select: STORED_FIELDS });
  if (existing && !RESTARTABLE.includes(existing.status as MutationStatus)) return { kind: "exists", mutation: stored(existing) };
  await prisma.toolMutation.upsert({
    where: { mutationKey: start.mutationKey },
    create: {
      mutationKey: start.mutationKey,
      sessionId: start.sessionId,
      path: start.path,
      preVersion: start.preVersion,
      postSha256: start.postSha256,
      status: "pending",
      pendingContentEncrypted,
    },
    update: { status: "pending", pendingContentEncrypted },
  });
  return { kind: "started" };
}

export async function settleMutation(mutationKey: string, status: SettledStatus): Promise<void> {
  await prisma.toolMutation.update({ where: { mutationKey }, data: { status, pendingContentEncrypted: null } });
}

export async function pendingMutations(sessionId: string): Promise<PendingMutation[]> {
  const rows = await prisma.toolMutation.findMany({
    where: { sessionId, status: "pending" },
    orderBy: { createdAt: "asc" },
    select: { ...STORED_FIELDS, pendingContentEncrypted: true },
  });
  return rows.map(({ pendingContentEncrypted, ...row }) => ({
    ...stored(row),
    content: pendingContentEncrypted === null ? "" : decryptSecret(pendingContentEncrypted),
  }));
}

export async function purgeExpiredMutations(now: Date): Promise<number> {
  const cutoff = new Date(now.getTime() - MUTATION_JOURNAL_TTL_DAYS * MS_PER_DAY);
  const deleted = await prisma.toolMutation.deleteMany({ where: { createdAt: { lt: cutoff }, status: { not: "conflicted" } } });
  return deleted.count;
}

export async function unresolvedConflicts(sessionId: string): Promise<readonly ConflictedMutation[]> {
  return prisma.toolMutation.findMany({
    where: { sessionId, status: "conflicted" },
    orderBy: [{ path: "asc" }, { createdAt: "asc" }],
    take: MAX_LISTED_CONFLICTS,
    select: { mutationKey: true, path: true, postSha256: true },
  });
}

export async function resolveConflict(mutationKey: string, sha256: string, now: Date): Promise<void> {
  await prisma.toolMutation.updateMany({ where: { mutationKey, status: "conflicted" }, data: { status: "resolved", resolvedSha256: sha256, resolvedAt: now } });
}

export async function projectConflictPaths(projectId: string): Promise<readonly string[]> {
  const rows = await prisma.toolMutation.findMany({
    where: { status: "conflicted", session: { projectId } },
    orderBy: { path: "asc" },
    take: MAX_LISTED_CONFLICTS,
    select: { path: true },
  });
  return [...new Set(rows.map((row) => row.path))];
}
