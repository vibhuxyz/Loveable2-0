import type { BuildOutcome } from "./types";

export function describeBuildOutcome(outcome: BuildOutcome): string {
  const { snapshot } = outcome;
  const parts = [`${outcome.kind}`, `job=${snapshot.jobStatus}`, `run=${snapshot.runStatus ?? "-"}`];
  if (snapshot.stopReason) parts.push(`stopReason=${snapshot.stopReason}`);
  if (snapshot.jobError) parts.push(`jobError=${snapshot.jobError}`);
  const failed = snapshot.failedTasks.length;
  if (failed > 0) parts.push(`failedTasks=${failed}`);
  const pending = snapshot.taskCounts["PENDING"] ?? 0;
  if (pending > 0) parts.push(`pendingTasks=${pending}`);
  return parts.join(" ");
}
