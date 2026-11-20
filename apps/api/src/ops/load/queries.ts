import { JobStatus, prisma } from "@repo/db";
import {
  ACTIVE_JOB_STATUSES,
  MAX_EVENTS,
  MAX_JOBS_FOR_STATS,
  MAX_MESSAGES,
  MAX_TABLE_ROWS,
} from "../constants";

const ACTIVE: JobStatus[] = [...ACTIVE_JOB_STATUSES];

export function ownedJobWhere(userId: string) {
  return { session: { project: { userId } } };
}

export function loadCounts(userId: string) {
  const ownedJob = ownedJobWhere(userId);
  return Promise.all([
    prisma.job.count({ where: ownedJob }),
    prisma.turnRecord.count({ where: { job: ownedJob } }),
    prisma.job.count({ where: { ...ownedJob, status: { in: ACTIVE } } }),
    prisma.billingEntry.aggregate({ where: { userId, kind: "usage" }, _sum: { credits: true, costUsd: true } }),
    prisma.session.aggregate({ where: { project: { userId } }, _sum: { tokenIn: true, tokenOut: true } }),
  ]);
}

export function loadSpendByPurpose(userId: string) {
  return prisma.billingEntry.groupBy({
    by: ["purpose"],
    where: { userId, kind: "usage" },
    _sum: { credits: true },
    _count: true,
  });
}

export function loadJobs(userId: string) {
  return prisma.job.findMany({
    where: ownedJobWhere(userId),
    orderBy: { createdAt: "desc" },
    take: MAX_JOBS_FOR_STATS,
    select: {
      id: true,
      sessionId: true,
      status: true,
      error: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export function loadSessions(userId: string) {
  return prisma.session.findMany({
    where: { project: { userId } },
    orderBy: { updatedAt: "desc" },
    take: MAX_TABLE_ROWS,
    select: {
      id: true,
      title: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      project: { select: { name: true } },
      jobs: { select: { status: true, leaseExpiresAt: true, updatedAt: true } },
    },
  });
}

export function loadRunEvents(userId: string) {
  return prisma.runEvent.findMany({
    where: { run: { session: { project: { userId } } } },
    orderBy: { createdAt: "desc" },
    take: MAX_EVENTS,
    select: {
      id: true,
      type: true,
      data: true,
      createdAt: true,
      run: { select: { sessionId: true } },
    },
  });
}

export function loadMessages(sessionIds: readonly string[]) {
  if (sessionIds.length === 0) return Promise.resolve([]);
  return prisma.message.findMany({
    where: { sessionId: { in: [...sessionIds] } },
    orderBy: { createdAt: "desc" },
    take: MAX_MESSAGES,
    select: {
      id: true,
      sessionId: true,
      type: true,
      role: true,
      content: true,
      createdAt: true,
      data: true,
    },
  });
}
