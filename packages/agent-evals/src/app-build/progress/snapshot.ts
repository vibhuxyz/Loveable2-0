import { creditsToUsd } from "@repo/contracts";
import { prisma } from "@repo/db";
import { MAX_ERROR_CHARS, MAX_FAILED_TASKS_REPORTED, MAX_STOP_MESSAGES_SCANNED } from "./constants";
import { latestStopReason } from "./stop-reason";
import type { BuildSnapshot, FailedTask } from "./types";

export interface SnapshotTarget {
  readonly jobId: string;
  readonly sessionId: string;
  readonly blueprintId: string;
}

function countByStatus(statuses: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const status of statuses) counts[status] = (counts[status] ?? 0) + 1;
  return counts;
}

export async function readBuildSnapshot(target: SnapshotTarget): Promise<BuildSnapshot> {
  const [job, run, tasks, stopMessages] = await Promise.all([
    prisma.job.findUnique({ where: { id: target.jobId }, select: { status: true, error: true } }),
    prisma.run.findFirst({ where: { sessionId: target.sessionId }, orderBy: { createdAt: "desc" }, select: { id: true, status: true, spentCredits: true } }),
    prisma.task.findMany({
      where: { blueprintId: target.blueprintId },
      orderBy: { createdAt: "asc" },
      select: {
        title: true,
        status: true,
        attempts: { orderBy: { attemptNumber: "desc" }, select: { error: true, attemptNumber: true } },
      },
    }),
    prisma.message.findMany({ where: { sessionId: target.sessionId }, orderBy: { seq: "desc" }, take: MAX_STOP_MESSAGES_SCANNED, select: { data: true } }),
  ]);
  const failedTasks: FailedTask[] = tasks
    .filter((task) => task.status === "FAILED")
    .slice(0, MAX_FAILED_TASKS_REPORTED)
    .map((task) => ({
      title: task.title,
      attempts: task.attempts.length,
      lastError: (task.attempts.find((attempt) => attempt.error)?.error ?? "no error recorded").slice(0, MAX_ERROR_CHARS),
    }));
  return {
    jobStatus: job?.status ?? "MISSING",
    jobError: job?.error ?? undefined,
    runStatus: run?.status,
    stopReason: latestStopReason(stopMessages),
    taskCounts: countByStatus(tasks.map((task) => task.status)),
    failedTasks,
    costUsd: creditsToUsd(Number(run?.spentCredits ?? 0n)),
    attemptCount: tasks.reduce((total, task) => total + task.attempts.length, 0),
  };
}
