import { FAILED_JOB_STATUS, STALE_AFTER_MS } from "../constants";
import type { LoadedJob, LoadedMessage, LoadedPurposeSpend, LoadedRunEvent, LoadedSession } from "../types";

export function mapJob(job: {
  id: string;
  sessionId: string;
  status: string;
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
}): LoadedJob {
  return {
    id: job.id,
    sessionId: job.sessionId,
    status: job.status,
    error: job.error,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
}

export function mapSession(
  session: {
    id: string;
    title: string | null;
    status: string;
    createdAt: Date;
    updatedAt: Date;
    project: { name: string };
    jobs: readonly { status: string; leaseExpiresAt: Date | null; updatedAt: Date }[];
  },
  now: Date,
): LoadedSession {
  return {
    id: session.id,
    title: session.title,
    status: session.status,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    projectName: session.project.name,
    jobCount: session.jobs.length,
    failedCount: session.jobs.filter((job) => job.status === FAILED_JOB_STATUS).length,
    isStale: session.jobs.some((job) => isSessionJobStale(job, now)),
  };
}

export function mapMessage(message: LoadedMessage): LoadedMessage {
  return message;
}

export function mapRunEvent(event: {
  id: string;
  type: string;
  data: unknown;
  createdAt: Date;
  run: { sessionId: string };
}): LoadedRunEvent {
  return {
    id: event.id,
    type: event.type,
    data: event.data,
    createdAt: event.createdAt,
    sessionId: event.run.sessionId,
  };
}

export function mapPurposeSpend(row: {
  purpose: string | null;
  _sum: { credits: bigint | null };
  _count: number;
}): LoadedPurposeSpend {
  return { purpose: row.purpose, credits: Number(row._sum.credits ?? 0n), calls: row._count };
}

function isSessionJobStale(
  job: { status: string; leaseExpiresAt: Date | null; updatedAt: Date },
  now: Date,
): boolean {
  if (job.status === "QUEUED" || job.status === "SUCCEEDED" || job.status === "FAILED" || job.status === "CANCELLED") {
    return false;
  }
  if (job.leaseExpiresAt) return job.leaseExpiresAt.getTime() < now.getTime();
  return now.getTime() - job.updatedAt.getTime() > STALE_AFTER_MS;
}
