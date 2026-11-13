import { TERMINAL_JOB_STATUSES } from "../constants";
import type { LoadedJob, LoadedMessage } from "../types";

const TERMINAL = new Set<string>(TERMINAL_JOB_STATUSES);

export function durationMs(job: LoadedJob, now: Date): number | null {
  if (job.status === "QUEUED") return null;
  const end = TERMINAL.has(job.status) ? job.updatedAt : now;
  return Math.max(0, end.getTime() - job.createdAt.getTime());
}

export function firstReplyMs(
  job: LoadedJob,
  messagesBySession: ReadonlyMap<string, readonly LoadedMessage[]>,
): number | null {
  const messages = messagesBySession.get(job.sessionId);
  if (!messages) return null;
  const createdAtMs = job.createdAt.getTime();
  const endMs = TERMINAL.has(job.status) ? job.updatedAt.getTime() : Number.POSITIVE_INFINITY;
  const reply = messages.find((message) => {
    const at = message.createdAt.getTime();
    return message.role === "assistant" && message.type === "text" && at >= createdAtMs && at <= endMs;
  });
  if (!reply) return null;
  return Math.max(0, reply.createdAt.getTime() - createdAtMs);
}

export function groupMessages(
  messages: readonly LoadedMessage[],
): Map<string, LoadedMessage[]> {
  const grouped = new Map<string, LoadedMessage[]>();
  for (const message of messages) {
    const list = grouped.get(message.sessionId) ?? [];
    list.push(message);
    grouped.set(message.sessionId, list);
  }
  for (const list of grouped.values()) {
    list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }
  return grouped;
}

export function turnIndexByJob(jobs: readonly LoadedJob[]): Map<string, number> {
  const bySession = new Map<string, LoadedJob[]>();
  for (const job of jobs) {
    const list = bySession.get(job.sessionId) ?? [];
    list.push(job);
    bySession.set(job.sessionId, list);
  }
  const index = new Map<string, number>();
  for (const list of bySession.values()) {
    list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    list.forEach((job, position) => index.set(job.id, position + 1));
  }
  return index;
}
