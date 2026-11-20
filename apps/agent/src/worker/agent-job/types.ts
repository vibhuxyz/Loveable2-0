import type { AgentEventSink, Provider } from "@repo/agent-core";
import type { EffortLevel, PlanId, VerificationResult } from "@repo/contracts";
import type { Job, JobFenceRef, Message, Session } from "@repo/db";
import type { HostMirrorRuntime } from "../host-mirror-runtime";
import type { createPersist } from "../persist";

export type Persist = ReturnType<typeof createPersist>;

export interface JobContext {
  readonly job: Job;
  readonly session: Session;
  readonly userId: string;
  readonly fence: JobFenceRef;
  readonly worktreeSessionId: string;
  readonly worktreeDir: string;
  readonly priorRows: Message[];
  readonly persist: Persist;
}

export interface TurnEnv {
  readonly context: JobContext;
  readonly runtime: HostMirrorRuntime;
  readonly emit: AgentEventSink;
  readonly signal: AbortSignal;
  readonly provider: Provider | undefined;
  readonly plan: PlanId;
  readonly effort: EffortLevel;
  readonly requestedModel: string;
}

export interface TurnOutcome {
  readonly stopReason: string;
  readonly verificationPassed: boolean;
  readonly verifyGaveUp: boolean;
  readonly verifyResults: VerificationResult[];
}
