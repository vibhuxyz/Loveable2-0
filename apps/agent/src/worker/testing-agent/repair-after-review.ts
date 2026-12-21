import { tmpdir } from "node:os";
import path from "node:path";
import { OpenAiProvider, resolveRunModel, type VisualIssue } from "@repo/agent-core";
import type { BrowserCheckResult } from "@repo/browser";
import { createLogger } from "@repo/logger";
import { execViaRuntime } from "@repo/tools";
import { runBrowserCheckStep } from "../browser-check-step";
import { blockingFindings, createRepairTurn, planRepair, runBrowserRepair, type BrowserRepairOutcome, type RepairTurn } from "../browser-repair";
import { openRepairDiagnostics } from "../diagnostics";
import { classifyFailure, workspaceCheckpoint } from "../repair-loop";
import { runVerifyStep } from "../verify-step";
import { decideRepair } from "./parse-review";
import { formatTestingRepairPrompt } from "./prompt";
import { recheckEvidence, runReview } from "./run-review";
import type { RepairBlock, RepairStatus, RepairSupport, ReviewInput } from "./types";

const log = createLogger("testing-agent");
const RECHECK_NOTE_CHARS = 600;
const DIAGNOSTIC_SHOTS_DIR = "appwright-repair-shots";

export interface RepairContext {
  readonly input: ReviewInput;
  readonly mustFix: readonly string[];
  readonly measured: readonly string[];
  readonly check: BrowserCheckResult | undefined;
  readonly issues: readonly VisualIssue[];
  readonly changedPaths: readonly string[];
  readonly usedBrowserAgent: boolean;
}

export interface RepairResult {
  readonly status: RepairStatus;
  readonly remaining: readonly string[];
  readonly blockedBy?: RepairBlock;
}

function repairModel(input: ReviewInput): string {
  return resolveRunModel({
    sessionModel: input.sessionModel,
    plan: input.plan ?? "FREE",
    profile: "coding",
    ...(input.effort !== undefined ? { effort: input.effort } : {}),
  });
}

function repairTurnFor(input: ReviewInput): RepairTurn {
  return input.repairTurn ?? createRepairTurn({
    messages: input.messages,
    provider: input.provider ?? new OpenAiProvider({ model: repairModel(input) }),
    runtime: input.runtime,
    emit: input.emit,
    signal: input.signal,
    sessionId: input.sessionId,
    userId: input.userId,
    jobId: input.jobId,
    worktreeDir: input.worktreeDir,
  });
}

function recheckStep(input: ReviewInput) {
  return (recheck?: Parameters<typeof runBrowserCheckStep>[0]["recheck"]) =>
    runBrowserCheckStep({ projectId: input.projectId, sessionId: input.sessionId, worktreeDir: input.worktreeDir, persist: input.persist, ...(recheck ? { recheck } : {}) });
}

function repairSupportFor(input: ReviewInput): RepairSupport {
  if (input.repairSupport) return input.repairSupport;
  if (input.repairTurn) return {};
  const settle = async (): Promise<boolean> => {
    await input.runtime.flush();
    const verify = await runVerifyStep({ sessionId: input.sessionId, worktreeDir: input.worktreeDir, maxAttempts: 1, history: [] });
    return verify.passed;
  };
  return {
    checkpoint: workspaceCheckpoint(execViaRuntime(input.runtime), settle),
    openDiagnostics: () =>
      openRepairDiagnostics({
        worktreeDir: input.worktreeDir,
        projectId: input.projectId,
        outputDir: path.join(tmpdir(), DIAGNOSTIC_SHOTS_DIR, input.sessionId),
        signal: input.signal,
      }),
  };
}

function unrepairableBlock(check: BrowserCheckResult): RepairBlock | undefined {
  if (check.status !== "checked") return undefined;
  const texts = [...blockingFindings(check.report.findings).map((finding) => finding.message), check.serverErrors ?? ""];
  const classified = classifyFailure(texts);
  if (classified.kind === "application") return undefined;
  return { reason: classified.kind, detail: classified.evidence ?? classified.kind };
}

const OUTCOME_STATUS: Readonly<Record<BrowserRepairOutcome, RepairStatus>> = {
  "not-needed": "fixed",
  fixed: "fixed",
  "still-failing": "still-failing",
  "repair-failed": "repair-failed",
  "recheck-unavailable": "recheck-unavailable",
  "rolled-back": "rolled-back",
};

async function recheckWithAgent(ctx: RepairContext, items: readonly string[]): Promise<RepairResult> {
  const rerun = await runReview(ctx.input, recheckEvidence(items, ctx.changedPaths), "recheck");
  if (!rerun.usedBrowser || !rerun.review) {
    await ctx.input.persist({ role: "assistant", type: "text", content: "⚠️ The repaired items could not be re-verified in the browser (recheck did not run)." });
    return { status: "recheck-unavailable", remaining: items };
  }
  const decision = decideRepair(rerun.review, []);
  const passed = decision.status === "pass";
  const detail = passed ? rerun.review.notes : decision.mustFix.join("; ");
  await ctx.input.persist({
    role: "assistant",
    type: "text",
    content: `${passed ? "✅ Browser recheck passed" : "❌ Browser recheck still failing"}: ${detail}`.slice(0, RECHECK_NOTE_CHARS),
    data: { browserRecheck: { passed, mustFix: decision.mustFix } },
  });
  return passed ? { status: "fixed", remaining: [] } : { status: "still-failing", remaining: decision.mustFix };
}

async function recheckWholeScope(ctx: RepairContext): Promise<RepairResult> {
  const after = await recheckStep(ctx.input)();
  if (!after || after.status !== "checked") return { status: "recheck-unavailable", remaining: ctx.mustFix };
  const remaining = blockingFindings(after.report.findings).map((finding) => `${finding.route} (${finding.viewport}) ${finding.kind}: ${finding.message}`);
  return remaining.length > 0 ? { status: "still-failing", remaining } : { status: "fixed", remaining: [] };
}

async function blocked(ctx: RepairContext, block: RepairBlock): Promise<RepairResult> {
  const content = `⛔ Not repaired: this is a ${block.reason} problem the code cannot fix (${block.detail}). Connect or fix it, then retry.`;
  await ctx.input.persist({ role: "assistant", type: "text", content: content.slice(0, RECHECK_NOTE_CHARS) });
  return { status: "blocked", remaining: ctx.mustFix, blockedBy: block };
}

async function repairMeasured(ctx: RepairContext, repairTurn: RepairTurn): Promise<RepairResult | undefined> {
  const findings = ctx.check?.status === "checked" ? ctx.check.report.findings : [];
  const plan = planRepair(findings, ctx.issues);
  if (!plan || !ctx.check) return undefined;
  const block = unrepairableBlock(ctx.check);
  if (block) return blocked(ctx, block);
  const known = new Set(ctx.measured);
  const extraMustFix = ctx.mustFix.filter((item) => !known.has(item));
  const outcome = await runBrowserRepair({
    check: ctx.check,
    issues: ctx.issues,
    changedPaths: ctx.changedPaths,
    ...(extraMustFix.length > 0 ? { extraMustFix } : {}),
    persist: ctx.input.persist,
    recheck: (scope) => recheckStep(ctx.input)(scope),
    runRepairTurn: repairTurn,
    ...repairSupportFor(ctx.input),
  });
  log.info("testing repair", { sessionId: ctx.input.sessionId, outcome });
  const status = OUTCOME_STATUS[outcome];
  if (status !== "fixed") return { status, remaining: ctx.mustFix };
  if (extraMustFix.length > 0 && ctx.usedBrowserAgent) return recheckWithAgent(ctx, extraMustFix);
  return { status, remaining: [] };
}

export async function repairAfterReview(ctx: RepairContext): Promise<RepairResult> {
  const repairTurn = repairTurnFor(ctx.input);
  const measured = await repairMeasured(ctx, repairTurn);
  if (measured) return measured;
  const prompt = formatTestingRepairPrompt(ctx.mustFix, ctx.changedPaths);
  await ctx.input.persist({ role: "user", type: "text", content: prompt, data: { verificationRetry: true, testingRepair: true } });
  if (!(await repairTurn(prompt))) {
    await ctx.input.persist({ role: "assistant", type: "text", content: "❌ The testing repair did not pass typecheck and build, so the must-fix items remain." });
    return { status: "repair-failed", remaining: ctx.mustFix };
  }
  await ctx.input.persist({ role: "assistant", type: "text", content: "✅ The testing repair passed typecheck and build." });
  if (ctx.usedBrowserAgent) return recheckWithAgent(ctx, ctx.mustFix);
  if (ctx.check?.status === "checked") return recheckWholeScope(ctx);
  return { status: "fixed", remaining: [] };
}
