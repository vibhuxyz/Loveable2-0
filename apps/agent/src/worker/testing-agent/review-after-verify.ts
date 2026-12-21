import type { VisualIssue } from "@repo/agent-core";
import type { BrowserCheckResult } from "@repo/browser";
import { isBrowserCheckEnabled, runBrowserCheckStep } from "../browser-check-step";
import { reviewNewPages } from "../browser-repair";
import { worktreeChangeScope } from "../browser-scope";
import { publishStatus } from "../persist";
import { browserStatusOf } from "./browser-status";
import { DELEGATED_STATUS, FINISHED_STATUS } from "./constants";
import { measuredMustFix, testingEvidence } from "./evidence";
import { decideRepair } from "./parse-review";
import { repairAfterReview } from "./repair-after-review";
import { runReview } from "./run-review";
import type { BrowserStatus, ReviewInput, ReviewOutcome, TestingReview } from "./types";

const SUMMARY_NOTE_CHARS = 180;

interface BrowserBundle {
  readonly check: BrowserCheckResult | undefined;
  readonly issues: readonly VisualIssue[];
  readonly status: BrowserStatus;
}

async function loadBrowser(input: ReviewInput): Promise<BrowserBundle> {
  const isEnabled = input.browserEnabled ?? isBrowserCheckEnabled();
  if (!isEnabled) return { check: undefined, issues: [], status: "disabled" };
  const params = { projectId: input.projectId, sessionId: input.sessionId, worktreeDir: input.worktreeDir, persist: input.persist };
  const check = await runBrowserCheckStep(params);
  const issues = await reviewNewPages({
    check,
    ...params,
    sessionModel: input.sessionModel,
    ...(input.plan ? { plan: input.plan } : {}),
    emit: input.emit,
  });
  return { check, issues, status: browserStatusOf(isEnabled, check) };
}

function summaryNotes(review: TestingReview | undefined, measured: readonly string[]): string {
  if (measured.length > 0 && review?.status === "pass") return "Measured browser problems still need a fix.";
  if (!review) return "Testing agent did not return a review.";
  return review.notes;
}

function verdictLine(status: TestingReview["status"], browser: BrowserStatus): string {
  if (status === "fail") return "Testing Agent: fail.";
  return browser === "checked" ? "Testing Agent: pass." : "Testing Agent: code review only, not checked in a browser.";
}

function cancelled(notes: string, browser: BrowserStatus): ReviewOutcome {
  return { notes, browser, repair: "none", remaining: [], isCancelled: true };
}

export async function reviewAfterVerification(input: ReviewInput): Promise<ReviewOutcome> {
  if (input.signal.aborted) return cancelled("", "disabled");
  const publish = input.publish ?? ((detail: string) => publishStatus(input.sessionId, "RUNNING", detail));
  const changedPaths = (await worktreeChangeScope(input.worktreeDir))?.changedPaths ?? [];
  const browser = await loadBrowser(input);
  publish(DELEGATED_STATUS);
  const evidence = testingEvidence({ verifyResults: input.verifyResults, check: browser.check, issues: browser.issues, changedPaths });
  const ran = input.signal.aborted ? { review: undefined, usedBrowser: false } : await runReview(input, evidence, "verify");
  publish(FINISHED_STATUS);
  const measured = measuredMustFix(browser.check, browser.issues);
  const decision = decideRepair(ran.review, measured);
  const notes = summaryNotes(ran.review, measured).slice(0, SUMMARY_NOTE_CHARS);
  await input.persist({
    role: "assistant",
    type: "text",
    content: `${verdictLine(decision.status, browser.status)}${notes.length > 0 ? ` ${notes}` : ""}`,
    data: { transcriptOnly: true, testingAgent: true, delegation: "Testing Agent", status: decision.status },
  });
  if (input.signal.aborted) return cancelled(notes, browser.status);
  if (decision.mustFix.length === 0) return { notes, browser: browser.status, repair: "none", remaining: [], isCancelled: false };
  const repaired = await repairAfterReview({
    input,
    mustFix: decision.mustFix,
    measured,
    check: browser.check,
    issues: browser.issues,
    changedPaths,
    usedBrowserAgent: ran.usedBrowser,
  });
  if (input.signal.aborted) return cancelled(notes, browser.status);
  return { notes, browser: browser.status, repair: repaired.status, remaining: repaired.remaining, isCancelled: false, ...(repaired.blockedBy ? { blockedBy: repaired.blockedBy } : {}) };
}
