import { resolveBrowserMode, type BrowserMode } from "@repo/browser";
import {
  RECHECK_DEADLINE_MS,
  RECHECK_MAX_COST_USD,
  RECHECK_MAX_ITERATIONS,
  RECHECK_MAX_TOKENS,
  VERIFY_DEADLINE_MS,
  VERIFY_MAX_COST_USD,
  VERIFY_MAX_ITERATIONS,
  VERIFY_MAX_TOKENS,
} from "./constants";

export type BrowserAgentPhase = "verify" | "recheck";

export function isBrowserAgentEnabled(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return env.BROWSER_AGENT === "true";
}

export function browserModeFromEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
  platform: string = process.platform,
): BrowserMode {
  return resolveBrowserMode({ env, platform });
}

export function browserAgentBudget(phase: BrowserAgentPhase, nowMs: number) {
  if (phase === "verify") {
    return { maxIterations: VERIFY_MAX_ITERATIONS, maxTokens: VERIFY_MAX_TOKENS, maxCostUsd: VERIFY_MAX_COST_USD, deadline: nowMs + VERIFY_DEADLINE_MS };
  }
  return { maxIterations: RECHECK_MAX_ITERATIONS, maxTokens: RECHECK_MAX_TOKENS, maxCostUsd: RECHECK_MAX_COST_USD, deadline: nowMs + RECHECK_DEADLINE_MS };
}
