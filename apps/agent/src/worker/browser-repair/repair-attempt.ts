import type { VisualIssue } from "@repo/agent-core";
import type { BrowserCheckResult, BrowserRecheck, Finding } from "@repo/browser";
import type { TreeSnapshot } from "@repo/tools";
import type { RepairDiagnostics } from "../diagnostics";
import type { PersistFields } from "../persist";
import {
  EvidenceLog,
  RUNTIME_FINDING_KINDS,
  findingFingerprint,
  strategyFor,
  strategyLines,
  type AttemptSignals,
  type PreviousAttempt,
  type RepairCheckpoint,
} from "../repair-loop";
import { blockingFindings, describeRemaining, formatRepairPrompt, planRepair, type RepairPlan } from "./plan-repair";
import type { RepairSession, RepairTurn } from "./repair-turn";

export type BrowserRepairOutcome = "not-needed" | "fixed" | "still-failing" | "repair-failed" | "recheck-unavailable" | "rolled-back";

export interface BrowserRepairParams {
  readonly check: BrowserCheckResult | undefined;
  readonly issues: readonly VisualIssue[];
  readonly changedPaths: readonly string[];
  readonly extraMustFix?: readonly string[];
  readonly runRepairTurn: RepairTurn;
  readonly recheck: (scope: BrowserRecheck) => Promise<BrowserCheckResult | undefined>;
  readonly persist: (fields: PersistFields) => Promise<unknown>;
  readonly openDiagnostics?: () => Promise<RepairDiagnostics>;
  readonly checkpoint?: RepairCheckpoint;
  readonly maxAttempts?: number;
}

export interface LoopState {
  readonly attempt: number;
  readonly plan: RepairPlan;
  readonly serverErrors: string | undefined;
  readonly previous?: PreviousAttempt;
  readonly signals?: AttemptSignals;
}

export interface LoopContext {
  readonly params: BrowserRepairParams;
  readonly skill: string;
  readonly maxAttempts: number;
}

export type AttemptResult =
  | { readonly kind: "done"; readonly outcome: BrowserRepairOutcome }
  | { readonly kind: "retry"; readonly outcome: "still-failing" | "rolled-back"; readonly remaining: readonly Finding[]; readonly next: LoopState & { readonly signals: AttemptSignals } };

const BROKE_BUILD = "❌ The browser repair attempt did not pass typecheck and build, so the problems above remain.";
const RESTORE_FAILED = "❌ The browser repair attempt broke typecheck or build and its changes could not be rolled back.";

function messages(findings: readonly Finding[]): string[] {
  return findings.map((finding) => `${finding.route} (${finding.viewport}) ${finding.kind}: ${finding.message}`);
}

function once(release: () => Promise<void>): () => Promise<void> {
  const state = { released: undefined as Promise<void> | undefined };
  return () => (state.released ??= release());
}

async function openSession(params: BrowserRepairParams, plan: RepairPlan, evidence: EvidenceLog): Promise<{ session: RepairSession; notes: readonly string[] } | undefined> {
  if (!params.openDiagnostics) return undefined;
  const diagnostics = await params.openDiagnostics();
  const isRuntimeFailure = plan.findings.some((finding) => RUNTIME_FINDING_KINDS.has(finding.kind));
  const session = { tools: diagnostics.tools, evidence, isEvidenceRequired: isRuntimeFailure && diagnostics.tools.length > 0, release: once(() => diagnostics.close()) };
  return { session, notes: diagnostics.notes };
}

function retry(state: LoopState, remaining: readonly Finding[], details: { readonly changes: string; readonly isRolledBack: boolean; readonly evidence: EvidenceLog; readonly plan: RepairPlan; readonly serverErrors: string | undefined }): AttemptResult {
  const signals = { fingerprint: findingFingerprint(messages(remaining)), evidenceDigest: details.evidence.digest() };
  const previous = { remaining: messages(remaining), changes: details.changes, isRolledBack: details.isRolledBack };
  const next = { attempt: state.attempt + 1, plan: details.plan, serverErrors: details.serverErrors, previous, signals };
  return { kind: "retry", outcome: details.isRolledBack ? "rolled-back" : "still-failing", remaining, next };
}

async function afterBrokenBuild(ctx: LoopContext, state: LoopState, before: TreeSnapshot | undefined, evidence: EvidenceLog): Promise<AttemptResult> {
  const { checkpoint, persist } = ctx.params;
  if (!before || !checkpoint) {
    await persist({ role: "assistant", type: "text", content: BROKE_BUILD });
    return { kind: "done", outcome: "repair-failed" };
  }
  const changes = await checkpoint.changesSince(before);
  if (!(await checkpoint.restore(before))) {
    await persist({ role: "assistant", type: "text", content: RESTORE_FAILED });
    return { kind: "done", outcome: "repair-failed" };
  }
  await persist({ role: "assistant", type: "text", content: `↩️ Repair attempt ${state.attempt} broke typecheck or build, so its changes were rolled back.`, data: { repairRollback: state.attempt } });
  return retry(state, state.plan.findings, { changes, isRolledBack: true, evidence, plan: state.plan, serverErrors: state.serverErrors });
}

async function afterRecheck(ctx: LoopContext, state: LoopState, before: TreeSnapshot | undefined, evidence: EvidenceLog): Promise<AttemptResult> {
  const after = await ctx.params.recheck(state.plan.recheck);
  if (!after || after.status !== "checked") return { kind: "done", outcome: "recheck-unavailable" };
  const remaining = blockingFindings(after.report.findings);
  if (remaining.length === 0) return { kind: "done", outcome: "fixed" };
  const { checkpoint, persist } = ctx.params;
  const changes = before && checkpoint ? await checkpoint.changesSince(before) : "";
  const isWorse = remaining.length > state.plan.findings.length && before !== undefined && checkpoint !== undefined;
  if (isWorse && !(await checkpoint.restore(before))) return { kind: "done", outcome: "repair-failed" };
  const plan = isWorse ? state.plan : (planRepair(after.report.findings, []) ?? state.plan);
  const note = isWorse ? `↩️ Repair attempt ${state.attempt} added problems and was rolled back` : `❌ After repair attempt ${state.attempt}, ${remaining.length} browser problem(s) remain`;
  await persist({ role: "assistant", type: "text", content: `${note}: ${describeRemaining(remaining)}.`, data: { transcriptOnly: true } });
  return retry(state, isWorse ? state.plan.findings : remaining, { changes, isRolledBack: isWorse, evidence, plan, serverErrors: after.serverErrors });
}

export async function runAttempt(ctx: LoopContext, state: LoopState): Promise<AttemptResult> {
  const before = await ctx.params.checkpoint?.take();
  const evidence = new EvidenceLog();
  const opened = await openSession(ctx.params, state.plan, evidence);
  const extraMustFix = state.attempt === 1 ? ctx.params.extraMustFix : undefined;
  const prompt = formatRepairPrompt(state.plan, {
    skill: ctx.skill,
    changedPaths: ctx.params.changedPaths,
    serverErrors: state.serverErrors,
    strategy: strategyLines(strategyFor(state.attempt), state.previous),
    ...(extraMustFix && extraMustFix.length > 0 ? { extraMustFix } : {}),
    ...(opened ? { diagnostics: opened.notes } : {}),
  });
  await ctx.params.persist({ role: "user", type: "text", content: prompt, data: { verificationRetry: true, browserRepair: true, repairAttempt: state.attempt } });
  const passed = await ctx.params.runRepairTurn(prompt, opened?.session).finally(() => opened?.session.release());
  if (!passed) return afterBrokenBuild(ctx, state, before, evidence);
  return afterRecheck(ctx, state, before, evidence);
}
