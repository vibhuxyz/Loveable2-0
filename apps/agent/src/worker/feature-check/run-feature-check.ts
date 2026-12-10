import type { AgentEventSink, Message, Provider } from "@repo/agent-core";
import { mismatchLine, type FeatureCheckHandler, type FeatureCheckRequest, type FeatureCheckVerdict } from "@repo/blueprint";
import type { BrowserCheckResult } from "@repo/browser";
import { isBrowserCheckEnabled, runBrowserCheckStep } from "../browser-check-step";
import { createRepairTurn } from "../browser-repair";
import type { HostMirrorRuntime } from "../host-mirror-runtime";
import type { PersistFields } from "../persist";
import { FEATURE_CHECK_VIEWPORTS } from "./constants";
import { blockingLines, featureRepairPrompt } from "./repair-prompt";

export interface FeatureCheckDeps {
  readonly projectId: string;
  readonly sessionId: string;
  readonly userId: string;
  readonly jobId: string;
  readonly worktreeDir: string;
  readonly runtime: HostMirrorRuntime;
  readonly provider: Provider;
  readonly systemMessages: readonly Message[];
  readonly emit: AgentEventSink;
  readonly persist: (fields: PersistFields) => Promise<unknown>;
  readonly browserCheck?: typeof runBrowserCheckStep;
  readonly repairTurn?: (prompt: string, request: FeatureCheckRequest) => Promise<boolean>;
}

const NO_COST = 0;

async function browserCheck(deps: FeatureCheckDeps, request: FeatureCheckRequest, intro: string): Promise<BrowserCheckResult | undefined> {
  if (request.routes.length === 0 || !isBrowserCheckEnabled()) return undefined;
  const check = deps.browserCheck ?? runBrowserCheckStep;
  const recheck = { routes: request.routes, viewports: FEATURE_CHECK_VIEWPORTS };
  return check({ projectId: deps.projectId, sessionId: deps.sessionId, worktreeDir: deps.worktreeDir, persist: deps.persist, recheck, intro });
}

function verdictOf(mismatchLines: readonly string[], blocking: readonly string[]): FeatureCheckVerdict {
  if (mismatchLines.length > 0) return { kind: "failed", problems: mismatchLines, costCredits: NO_COST };
  if (blocking.length > 0) return { kind: "warned", remaining: blocking, costCredits: NO_COST };
  return { kind: "passed", costCredits: NO_COST };
}

function defaultRepairTurn(deps: FeatureCheckDeps): (prompt: string, request: FeatureCheckRequest) => Promise<boolean> {
  return (prompt, request) =>
    createRepairTurn({
      messages: [...deps.systemMessages],
      provider: deps.provider,
      runtime: deps.runtime,
      emit: deps.emit,
      signal: request.signal,
      sessionId: deps.sessionId,
      userId: deps.userId,
      jobId: deps.jobId,
      worktreeDir: deps.worktreeDir,
      budget: request.budget,
      fenceTools: request.fenceTools,
    })(prompt);
}

export function createFeatureCheckHandler(deps: FeatureCheckDeps): FeatureCheckHandler {
  const repairTurn = deps.repairTurn ?? defaultRepairTurn(deps);
  return async (request) => {
    const check = await browserCheck(deps, request, `Checked the ${request.label} feature before starting the next one.`);
    const mismatchLines = request.mismatches.map(mismatchLine);
    const prompt = featureRepairPrompt({ label: request.label, mismatchLines, check });
    if (!prompt || !request.allowRepair) return verdictOf(mismatchLines, blockingLines(check));
    await repairTurn(prompt, request);
    const after = (await request.recheckContract()).map(mismatchLine);
    const recheck = blockingLines(check).length > 0 ? await browserCheck(deps, request, `Rechecked the ${request.label} feature after the repair.`) : undefined;
    return verdictOf(after, blockingLines(recheck));
  };
}
