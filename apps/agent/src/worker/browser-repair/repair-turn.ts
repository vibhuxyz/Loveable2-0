import { runAgentLoop, type AgentEventSink, type Budget, type Message, type Provider, type Runtime, type Tool } from "@repo/agent-core";
import { AGENT_LOOP_LIMITS, loopSpendLimits } from "@repo/contracts";
import { ALL_TOOLS, guardTools } from "@repo/tools";
import { reserveForJob } from "../job-wallet";
import { requireEvidenceFirst, type EvidenceLog } from "../repair-loop";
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

export interface RepairSession {
  readonly tools: readonly Tool[];
  readonly evidence: EvidenceLog;
  readonly isEvidenceRequired: boolean;
  release(): Promise<void>;
}

export type RepairTurn = (prompt: string, session?: RepairSession) => Promise<boolean>;

function turnTools(deps: RepairTurnDeps, session: RepairSession | undefined) {
  const guard = guardTools(ALL_TOOLS);
  const tools = session ? requireEvidenceFirst([...guard.tools, ...session.tools], session.evidence, { isRequired: session.isEvidenceRequired }) : guard.tools;
  return deps.fenceTools?.(tools) ?? { tools, restoreFailures: () => [] };
}

export function createRepairTurn(deps: RepairTurnDeps): RepairTurn {
  return async (prompt, session) => {
    const budget = await turnBudget(deps);
    deps.messages.push({ role: "user", type: "text", content: prompt });
    const fenced = turnTools(deps, session);
    const stopReason = await runAgentLoop({
      usagePurpose: "browser_repair",
      messages: deps.messages,
      tools: fenced.tools,
      provider: deps.provider,
      runtime: deps.runtime,
      emit: deps.emit,
      budget,
      signal: deps.signal,
      sessionId: deps.sessionId,
    }).finally(() => session?.release());
    if (stopReason !== "completed" || fenced.restoreFailures().length > 0) return false;
    await deps.runtime.flush();
    const verify = await runVerifyStep({ sessionId: deps.sessionId, worktreeDir: deps.worktreeDir, maxAttempts: 1, history: [] });
    return verify.passed;
  };
}
