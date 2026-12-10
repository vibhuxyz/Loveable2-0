import { runAgentLoop, type AgentEventSink, type Budget, type Message, type Provider, type Runtime, type Tool } from "@repo/agent-core";
import { AGENT_LOOP_LIMITS, loopSpendLimits } from "@repo/contracts";
import { ALL_TOOLS, guardTools } from "@repo/tools";
import { reserveForJob } from "../job-wallet";
import { runVerifyStep } from "../verify-step";

export interface RepairTurnDeps {
  readonly messages: Message[];
  readonly provider: Provider;
  readonly runtime: Runtime & { flush(): Promise<unknown> };
  readonly emit: AgentEventSink;
  readonly signal: AbortSignal;
  readonly sessionId: string;
  readonly userId: string;
  readonly jobId: string;
  readonly worktreeDir: string;
  readonly budget?: Budget;
  readonly fenceTools?: (tools: readonly Tool[]) => { readonly tools: Tool[]; readonly restoreFailures: () => readonly string[] };
}

async function turnBudget(deps: RepairTurnDeps): Promise<Budget> {
  if (deps.budget) return deps.budget;
  const reservedCredits = await reserveForJob({ userId: deps.userId, jobId: deps.jobId });
  return {
    maxIterations: AGENT_LOOP_LIMITS.maxIterations,
    ...loopSpendLimits(reservedCredits),
    deadline: Date.now() + AGENT_LOOP_LIMITS.loopDeadlineMs,
  };
}

export function createRepairTurn(deps: RepairTurnDeps): (prompt: string) => Promise<boolean> {
  return async (prompt) => {
    const budget = await turnBudget(deps);
    deps.messages.push({ role: "user", type: "text", content: prompt });
    const guard = guardTools(ALL_TOOLS);
    const fenced = deps.fenceTools?.(guard.tools);
    const stopReason = await runAgentLoop({
      usagePurpose: "browser_repair",
      messages: deps.messages,
      tools: fenced?.tools ?? guard.tools,
      provider: deps.provider,
      runtime: deps.runtime,
      emit: deps.emit,
      budget,
      signal: deps.signal,
      sessionId: deps.sessionId,
    });
    if (stopReason !== "completed" || (fenced?.restoreFailures().length ?? 0) > 0) return false;
    await deps.runtime.flush();
    const verify = await runVerifyStep({ sessionId: deps.sessionId, worktreeDir: deps.worktreeDir, maxAttempts: 1, history: [] });
    return verify.passed;
  };
}
