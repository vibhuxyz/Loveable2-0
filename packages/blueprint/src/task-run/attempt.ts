import {
  OpenAiProvider,
  bestModelsForPlan,
  isProviderCreditsDepleted,
  scaleBudget,
  type AgentEventSink,
  type Budget,
  type Provider,
  type StopReason,
} from "@repo/agent-core";
import { AGENT_LOOP_LIMITS, type EffortLevel, type PlanId } from "@repo/contracts";
import type { GeneratedAttempt } from "orchestrator";
import { writtenPathFromToolCall } from "../written-path";

const CENTS_PER_USD = 100;

export function providerChain(model: string, plan: PlanId): Provider[] {
  const models = [model, ...bestModelsForPlan(plan).filter((id) => id !== model)];
  return models.map((id) => new OpenAiProvider({ model: id }));
}

export function taskBudget(nowMs: number, effort?: EffortLevel, ceilingUsd?: number): Budget {
  const scaled = scaleBudget(
    {
      maxCostUsd: AGENT_LOOP_LIMITS.maxTaskCostUsd,
      maxIterations: AGENT_LOOP_LIMITS.maxTaskIterations,
    },
    effort,
  );
  return {
    maxIterations: scaled.maxIterations,
    maxTokens: AGENT_LOOP_LIMITS.maxTokens,
    maxCostUsd: ceilingUsd === undefined ? scaled.maxCostUsd : Math.min(scaled.maxCostUsd, ceilingUsd),
    deadline: nowMs + AGENT_LOOP_LIMITS.taskDeadlineMs,
  };
}

interface AttemptTotals {
  costUsd: number;
  writtenPaths: string[];
  lastError: string;
}

export function trackAttempt(conversationEmit: AgentEventSink | undefined): { emit: AgentEventSink; totals: AttemptTotals } {
  const totals: AttemptTotals = { costUsd: 0, writtenPaths: [], lastError: "" };
  const emit: AgentEventSink = (event) => {
    if (event.type === "usage") totals.costUsd += event.costUsd;
    if (event.type === "error") totals.lastError = event.message;
    if (event.type === "tool_call_start") {
      const path = writtenPathFromToolCall(event.toolName, event.args);
      if (path) totals.writtenPaths.push(path);
    }
    return conversationEmit?.(event);
  };
  return { emit, totals };
}

export function finishAttempt(stopReason: StopReason, totals: AttemptTotals): GeneratedAttempt {
  const costCents = Math.round(totals.costUsd * CENTS_PER_USD);
  const costUsd = totals.costUsd;
  if (stopReason === "completed") return { kind: "completed", costCents, costUsd, writtenPaths: totals.writtenPaths };
  if (stopReason === "budgetExceeded") return { kind: "budgetExceeded", costCents, costUsd };
  if (stopReason === "fatalError" && isProviderCreditsDepleted(totals.lastError)) {
    return { kind: "providerOutOfCredit", costCents, costUsd, error: totals.lastError };
  }
  return { kind: "failed", costCents, costUsd, error: totals.lastError || `Agent stopped: ${stopReason}` };
}

