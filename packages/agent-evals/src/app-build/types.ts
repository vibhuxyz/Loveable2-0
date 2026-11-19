import type { CheckResult } from "./checks";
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
  readonly isWorking: boolean;
}
