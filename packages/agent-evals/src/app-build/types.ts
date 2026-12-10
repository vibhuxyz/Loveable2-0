import type { CheckResult, EvaluationOutcome } from "./checks";
import type { RunMetrics } from "./metrics";
import type { BuildOutcome } from "./progress";

export interface AppRunResult {
  readonly appId: string;
  readonly startedAt: string;
  readonly durationMs: number;
  readonly projectId: string;
  readonly sessionId: string;
  readonly build: BuildOutcome;
  readonly isBuilt: boolean;
  readonly appUrl: string | undefined;
  readonly checks: readonly CheckResult[];
  readonly outcome: EvaluationOutcome;
  readonly metrics: RunMetrics;
}
