import { MAX_TABLE_ROWS } from "../constants";
import type { LoadedOps } from "../types";
import { mapJob, mapMessage, mapPurposeSpend, mapRunEvent, mapSession } from "./mappers";
import { loadCounts, loadJobs, loadMessages, loadRunEvents, loadSessions, loadSpendByPurpose } from "./queries";

export async function loadOpsRows(userId: string, now: Date): Promise<LoadedOps> {
  const [counts, jobs, sessions, runEvents, spend] = await Promise.all([
    loadCounts(userId),
    loadJobs(userId),
    loadSessions(userId),
    loadRunEvents(userId),
    loadSpendByPurpose(userId),
  ]);
  const [jobCount, turnCount, activeJobs, billing, tokens] = counts;
  const sessionIds = uniqueIds([
    ...jobs.slice(0, MAX_TABLE_ROWS).map((job) => job.sessionId),
    ...sessions.map((session) => session.id),
  ]);
  const messages = await loadMessages(sessionIds);
  return {
    jobs: jobs.map(mapJob),
    sessions: sessions.map((session) => mapSession(session, now)),
    messages: messages.map(mapMessage),
    runEvents: runEvents.map(mapRunEvent),
    spendByPurpose: spend.map(mapPurposeSpend),
    aggregates: {
      jobCount,
      turnCount,
      activeJobs,
      credits: Number(billing._sum.credits ?? 0n),
      costUsd: billing._sum.costUsd ?? 0,
      tokenIn: tokens._sum.tokenIn ?? 0,
      tokenOut: tokens._sum.tokenOut ?? 0,
    },
  };
}

function uniqueIds(ids: readonly string[]): string[] {
  return [...new Set(ids)].sort();
}
