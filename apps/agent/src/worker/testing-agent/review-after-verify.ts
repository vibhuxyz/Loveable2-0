import { OpenAiProvider, type VisualIssue } from "@repo/agent-core";
import type { BrowserCheckResult } from "@repo/browser";
import { createLogger } from "@repo/logger";
import { isBrowserCheckEnabled, runBrowserCheckStep } from "../browser-check-step";
import { createRepairTurn, planRepair, reviewNewPages, runBrowserRepair } from "../browser-repair";
import { worktreeChangeScope } from "../browser-scope";
import { publishStatus } from "../persist";
import { DELEGATED_STATUS, FINISHED_STATUS } from "./constants";
import { measuredMustFix, testingEvidence } from "./evidence";
import { decideRepair } from "./parse-review";
import { formatTestingRepairPrompt } from "./prompt";
import { recheckEvidence, runReview } from "./run-review";
import type { ReviewInput, ReviewOutcome, TestingReview } from "./types";

const log = createLogger("testing-agent");
const SUMMARY_NOTE_CHARS = 180;
const RECHECK_NOTE_CHARS = 600;

interface BrowserBundle {
  readonly check: BrowserCheckResult | undefined;
  readonly issues: readonly VisualIssue[];
}

function codingProvider(input: ReviewInput) {
  return input.provider ?? new OpenAiProvider({ model: input.sessionModel });
}

async function loadBrowser(input: ReviewInput): Promise<BrowserBundle> {
  if (!(input.browserEnabled ?? isBrowserCheckEnabled())) return { check: undefined, issues: [] };
  const params = { projectId: input.projectId, sessionId: input.sessionId, worktreeDir: input.worktreeDir, persist: input.persist };
  const check = await runBrowserCheckStep(params);
  return { check, issues: await reviewNewPages({ check, ...params, emit: input.emit }) };
}

function summaryNotes(review: TestingReview | undefined, measured: readonly string[]): string {
  if (measured.length > 0 && review?.status === "pass") return "Measured browser problems still need a fix.";
  if (!review) return "Testing agent did not return a review.";
  return review.notes;
}

async function repairOnce(input: ReviewInput, mustFix: readonly string[], measured: readonly string[], browser: BrowserBundle, changedPaths: readonly string[]): Promise<boolean> {
  const repairTurn = input.repairTurn ?? createRepairTurn({
    messages: input.messages,
    provider: codingProvider(input),
    runtime: input.runtime,
    emit: input.emit,
    signal: input.signal,
    sessionId: input.sessionId,
    userId: input.userId,
    jobId: input.jobId,
    worktreeDir: input.worktreeDir,
  });
  const findings = browser.check?.status === "checked" ? browser.check.report.findings : [];
  const plan = planRepair(findings, browser.issues);
  if (plan && browser.check) {
    const known = new Set(measured);
    const extraMustFix = mustFix.filter((item) => !known.has(item));
    const outcome = await runBrowserRepair({
      check: browser.check,
      issues: browser.issues,
      changedPaths,
      ...(extraMustFix.length > 0 ? { extraMustFix } : {}),
      persist: input.persist,
      recheck: (scope) => runBrowserCheckStep({ projectId: input.projectId, sessionId: input.sessionId, worktreeDir: input.worktreeDir, persist: input.persist, recheck: scope }),
      runRepairTurn: repairTurn,
    });
    log.info("testing repair", { sessionId: input.sessionId, outcome });
    return outcome === "fixed";
  }
  const prompt = formatTestingRepairPrompt(mustFix, changedPaths);
  await input.persist({ role: "user", type: "text", content: prompt, data: { verificationRetry: true, testingRepair: true } });
  const passed = await repairTurn(prompt);
  const content = passed
    ? "✅ The testing repair passed verification."
    : "❌ The testing repair did not pass typecheck and build, so the must-fix items remain.";
  await input.persist({ role: "assistant", type: "text", content });
  log.info("testing repair", { sessionId: input.sessionId, outcome: passed ? "fixed" : "repair-failed" });
  return passed;
}

async function recheckRepair(input: ReviewInput, mustFix: readonly string[], changedPaths: readonly string[]): Promise<boolean> {
  const rerun = await runReview(input, recheckEvidence(mustFix, changedPaths), "recheck");
  if (!rerun.usedBrowser || !rerun.review) {
    await input.persist({ role: "assistant", type: "text", content: "⚠️ The repaired items were not re-verified in the browser (recheck did not run)." });
    return true;
  }
  const decision = decideRepair(rerun.review, []);
  const passed = decision.status === "pass";
  const detail = passed ? rerun.review.notes : decision.mustFix.join("; ");
  await input.persist({
    role: "assistant",
    type: "text",
    content: `${passed ? "✅ Browser recheck passed" : "❌ Browser recheck still failing"}: ${detail}`.slice(0, RECHECK_NOTE_CHARS),
    data: { browserRecheck: { passed, mustFix: decision.mustFix } },
  });
  return passed;
}

function verdictLine(status: TestingReview["status"], browserChecked: boolean): string {
  if (status === "fail") return "Testing Agent: fail.";
  return browserChecked ? "Testing Agent: pass." : "Testing Agent: code review only, not checked in a browser.";
}

export async function reviewAfterVerification(input: ReviewInput): Promise<ReviewOutcome> {
  if (input.signal.aborted) return { passed: false, notes: "", browserChecked: false };
  const publish = input.publish ?? ((detail: string) => publishStatus(input.sessionId, "RUNNING", detail));
  const changedPaths = (await worktreeChangeScope(input.worktreeDir))?.changedPaths ?? [];
  const browser = await loadBrowser(input);
  publish(DELEGATED_STATUS);
  const evidence = testingEvidence({ verifyResults: input.verifyResults, check: browser.check, issues: browser.issues, changedPaths });
  const ran = input.signal.aborted ? { review: undefined, usedBrowser: false } : await runReview(input, evidence, "verify");
  const review = ran.review;
  publish(FINISHED_STATUS);
  const measured = measuredMustFix(browser.check, browser.issues);
  const decision = decideRepair(review, measured);
  const notes = summaryNotes(review, measured).slice(0, SUMMARY_NOTE_CHARS);
  const browserChecked = browser.check?.status === "checked" || ran.usedBrowser;
  await input.persist({
    role: "assistant",
    type: "text",
    content: `${verdictLine(decision.status, browserChecked)}${notes.length > 0 ? ` ${notes}` : ""}`,
    data: { transcriptOnly: true, testingAgent: true, delegation: "Testing Agent", status: decision.status },
  });
  if (input.signal.aborted) return { passed: false, notes, browserChecked };
  if (decision.mustFix.length === 0) return { passed: true, notes, browserChecked };
  const repaired = await repairOnce(input, decision.mustFix, measured, browser, changedPaths);
  if (!repaired || input.signal.aborted) return { passed: false, notes, browserChecked };
  if (!ran.usedBrowser) return { passed: true, notes, browserChecked };
  return { passed: await recheckRepair(input, decision.mustFix, changedPaths), notes, browserChecked };
}
