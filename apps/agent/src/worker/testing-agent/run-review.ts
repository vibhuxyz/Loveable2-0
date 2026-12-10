import { sessionBrowserReportPath } from "@repo/workspace";
import { browserAgentBudget, describeBrowserAgent, isBrowserAgentEnabled, runBrowserAgent, type BrowserAgentPhase } from "../browser-agent";
import { runTestingAgent } from "./run-testing-agent";
import type { ReviewInput, TestingEvidence, TestingReview } from "./types";

export interface ReviewRun {
  readonly review: TestingReview | undefined;
  readonly usedBrowser: boolean;
}

function wantsBrowserAgent(input: ReviewInput): boolean {
  return input.browserAgentEnabled ?? isBrowserAgentEnabled();
}

export async function runReview(input: ReviewInput, evidence: TestingEvidence, phase: BrowserAgentPhase): Promise<ReviewRun> {
  const readOnly = (): Promise<TestingReview | undefined> => runTestingAgent({ evidence, review: input, nowMs: Date.now() });
  if (!wantsBrowserAgent(input)) return { review: await readOnly(), usedBrowser: false };
  const run = await runBrowserAgent(
    {
      worktreeDir: input.worktreeDir,
      projectId: input.projectId,
      outputDir: input.reportDir ?? sessionBrowserReportPath(input.projectId, input.sessionId),
      sessionId: input.sessionId,
      phase,
      signal: input.signal,
      ...(input.browserAgentDeps ? { deps: input.browserAgentDeps } : {}),
      ...(input.publish ? { onActivity: (label: string) => input.publish?.(`Browser: ${label}`) } : {}),
    },
    (context) =>
      runTestingAgent({
        evidence,
        review: input,
        nowMs: Date.now(),
        extraTools: context.tools,
        brief: context.brief,
        budget: browserAgentBudget(phase, Date.now()),
      }),
  );
  if (run.status === "unavailable") {
    await input.persist({ role: "assistant", type: "text", content: `⚠️ Browser agent did not run: ${run.reason}`, data: { browserAgent: { status: "unavailable", reason: run.reason } } });
    return { review: await readOnly(), usedBrowser: false };
  }
  const summary = describeBrowserAgent(run.actions, run.isHeaded);
  await input.persist({ role: "assistant", type: "text", content: summary.content, data: { ...summary.data, transcriptOnly: true } });
  return { review: run.value, usedBrowser: true };
}

export function recheckEvidence(mustFix: readonly string[], changedPaths: readonly string[]): TestingEvidence {
  return {
    verification: ["A repair was applied for the items under Browser findings. Re-verify only those items."],
    routes: [],
    changedPaths,
    findings: mustFix,
    visualNotes: [],
  };
}
