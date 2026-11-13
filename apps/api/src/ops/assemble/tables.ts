import type { OpsBar, OpsSessionRow, OpsTurnRow } from "@repo/contracts";
import { MAX_BARS, MAX_TABLE_ROWS } from "../constants";
import { shortId } from "./text";
import { durationMs, firstReplyMs, turnIndexByJob } from "./timing";
import type { LoadedJob, LoadedMessage, LoadedSession } from "../types";

export function buildSessionRows(sessions: readonly LoadedSession[]): OpsSessionRow[] {
  return sessions.slice(0, MAX_TABLE_ROWS).map((session) => ({
    id: session.id,
    label: session.title?.trim() || `session-${shortId(session.id)}`,
    projectName: session.projectName,
    status: session.status.toLowerCase(),
    startedAt: session.createdAt.toISOString(),
    turnCount: session.jobCount,
    errorCount: session.failedCount,
    isStale: session.isStale,
  }));
}

export function buildTurnRows(
  jobs: readonly LoadedJob[],
  messagesBySession: ReadonlyMap<string, readonly LoadedMessage[]>,
  now: Date,
): OpsTurnRow[] {
  const turnIndex = turnIndexByJob(jobs);
  const newestFirst = [...jobs].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return newestFirst.slice(0, MAX_TABLE_ROWS).map((job) => {
    const total = durationMs(job, now);
    const firstReply = firstReplyMs(job, messagesBySession);
    return {
      id: job.id,
      sessionId: job.sessionId,
      sessionLabel: shortId(job.sessionId),
      turn: turnIndex.get(job.id) ?? 1,
      startedAt: job.createdAt.toISOString(),
      firstReplyMs: firstReply,
      totalMs: total,
      status: job.status.toLowerCase(),
    };
  });
}

export function buildBars(
  jobs: readonly LoadedJob[],
  messagesBySession: ReadonlyMap<string, readonly LoadedMessage[]>,
  now: Date,
): OpsBar[] {
  const turnIndex = turnIndexByJob(jobs);
  const oldestFirst = [...jobs]
    .filter((job) => durationMs(job, now) != null)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .slice(-MAX_BARS);
  return oldestFirst.map((job) => {
    const total = durationMs(job, now);
    const firstReply = firstReplyMs(job, messagesBySession);
    const remainder =
      total == null || firstReply == null ? total : Math.max(0, total - firstReply);
    return {
      id: job.id,
      label: `${shortId(job.sessionId)}#${turnIndex.get(job.id) ?? 1}`,
      firstReplyMs: firstReply,
      remainderMs: remainder,
      totalMs: total,
    };
  });
}
