import type { AgentEventSink, Message, Provider, Runtime } from "@repo/agent-core";
import type { EffortLevel, PlanId, VerificationResult } from "@repo/contracts";
import type { BrowserAgentDeps } from "../browser-agent";
import type { RepairTurn } from "../browser-repair";
import type { RepairDiagnostics } from "../diagnostics";
import type { PersistFields } from "../persist";
import type { RepairCheckpoint } from "../repair-loop";

export interface TestingEvidence {
  readonly verification: readonly string[];
  readonly routes: readonly string[];
  readonly changedPaths: readonly string[];
  readonly findings: readonly string[];
  readonly visualNotes: readonly string[];
}

export interface TestingReview {
  readonly status: "pass" | "fail";
  readonly notes: string;
  readonly mustFix: readonly string[];
}

export interface RepairDecision {
  readonly status: "pass" | "fail";
  readonly mustFix: readonly string[];
}

export type BrowserStatus = "checked" | "disabled" | "no-pages" | "browser-unavailable" | "app-failed" | "crashed";

export type RepairStatus = "none" | "fixed" | "still-failing" | "repair-failed" | "recheck-unavailable" | "rolled-back" | "blocked";

export interface RepairBlock {
  readonly reason: "provisioning" | "provider" | "infrastructure";
  readonly detail: string;
}

export interface RepairSupport {
  readonly openDiagnostics?: () => Promise<RepairDiagnostics>;
  readonly checkpoint?: RepairCheckpoint;
}

export interface ReviewOutcome {
  readonly notes: string;
  readonly browser: BrowserStatus;
  readonly repair: RepairStatus;
  readonly remaining: readonly string[];
  readonly isCancelled: boolean;
  readonly blockedBy?: RepairBlock;
}

export interface ReviewInput {
  readonly projectId: string;
  readonly sessionId: string;
  readonly userId: string;
  readonly jobId: string;
  readonly worktreeDir: string;
  readonly verifyResults: readonly VerificationResult[];
  readonly sessionModel: string;
  readonly plan?: PlanId;
  readonly effort?: EffortLevel;
  readonly provider?: Provider;
  readonly runtime: Runtime & { flush(): Promise<unknown> };
  readonly emit: AgentEventSink;
  readonly signal: AbortSignal;
  readonly persist: (fields: PersistFields) => Promise<unknown>;
  readonly messages: Message[];
  readonly browserEnabled?: boolean;
  readonly browserAgentEnabled?: boolean;
  readonly browserAgentDeps?: BrowserAgentDeps;
  readonly reportDir?: string;
  readonly publish?: (detail: string) => void;
  readonly repairTurn?: RepairTurn;
  readonly repairSupport?: RepairSupport;
}
