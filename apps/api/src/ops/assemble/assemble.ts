import type { OpsHealthProbe, OpsOverview } from "@repo/contracts";
import { buildErrorGroups } from "./errors";
import { buildEventRows } from "./events";
import { buildMetrics } from "./metrics";
import { buildSpendByPurpose } from "./spend";
import { buildBars, buildSessionRows, buildTurnRows } from "./tables";
import { durationMs, firstReplyMs, groupMessages } from "./timing";
import type { LoadedOps } from "../types";

export function assembleOverview(
  loaded: LoadedOps,
  health: readonly OpsHealthProbe[],
  now: Date,
): OpsOverview {
  const messagesBySession = groupMessages(loaded.messages);
  const firstReplySamples = loaded.jobs.flatMap((job) => {
    const sample = firstReplyMs(job, messagesBySession);
    return sample == null ? [] : [sample];
  });
  const totalSamples = loaded.jobs.flatMap((job) => {
    const sample = durationMs(job, now);
    return sample == null ? [] : [sample];
  });
  return {
    generatedAt: now.toISOString(),
    health: [...health],
    metrics: buildMetrics({
      turnCount: loaded.aggregates.turnCount,
      jobCount: loaded.aggregates.jobCount,
      activeJobs: loaded.aggregates.activeJobs,
      firstReplyMs: firstReplySamples,
      totalMs: totalSamples,
    }),
    bars: buildBars(loaded.jobs, messagesBySession, now),
    errors: buildErrorGroups(loaded.jobs),
    cost: {
      credits: loaded.aggregates.credits,
      costUsd: loaded.aggregates.costUsd,
      tokenIn: loaded.aggregates.tokenIn,
      tokenOut: loaded.aggregates.tokenOut,
      jobCount: loaded.aggregates.jobCount,
    },
    spendByPurpose: buildSpendByPurpose(loaded.spendByPurpose),
    sessions: buildSessionRows(loaded.sessions),
    turns: buildTurnRows(loaded.jobs, messagesBySession, now),
    events: buildEventRows(loaded.jobs, loaded.messages, loaded.runEvents),
    activeJobs: loaded.aggregates.activeJobs,
  };
}
