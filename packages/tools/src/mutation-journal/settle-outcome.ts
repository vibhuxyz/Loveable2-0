import type { SettledStatus } from "@repo/contracts";
import type { WriteIfMatchResult } from "@repo/agent-core";

export type MutationOrigin = "fresh" | "pending" | "applied";

export interface SettleDecision {
  readonly result: WriteIfMatchResult;
  readonly status: SettledStatus | undefined;
}

export function settleOutcome(attempt: WriteIfMatchResult, postSha256: string, origin: MutationOrigin): SettleDecision {
  if (attempt.kind === "written") return { result: attempt, status: "applied" };
  const isAlreadyApplied = attempt.current.kind === "sha256" && attempt.current.sha256 === postSha256;
  if (isAlreadyApplied) return { result: { kind: "written", sha256: postSha256 }, status: "applied" };
  if (origin === "fresh") return { result: attempt, status: "abandoned" };
  if (origin === "pending") return { result: attempt, status: "conflicted" };
  return { result: attempt, status: undefined };
}
