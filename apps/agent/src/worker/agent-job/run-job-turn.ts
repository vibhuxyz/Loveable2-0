import type { Provider } from "@repo/agent-core";
import type { PlanId } from "@repo/contracts";
import type { Sandbox } from "@repo/sandbox";
import { sessionEffort } from "../session-run-model";
import { finishTurn } from "./finish-turn";
import { createJobEmit } from "./job-emit";
import type { JobLease } from "./job-lease";
import { prepareTurn } from "./prepare-turn";
import { reviewAndHandoff } from "./review-and-handoff";
import { routeTurn } from "./route-turn";
import { runChatTurn } from "./run-chat-turn";
import type { JobContext, TurnEnv } from "./types";
import { verifyBlueprintRun } from "./verify-blueprint";

export interface JobRun {
  readonly context: JobContext;
  readonly lease: JobLease;
  readonly sandbox: Sandbox;
  readonly provider: Provider | undefined;
  readonly plan: PlanId;
  readonly reservedCredits: number;
}

export async function runJobTurn(run: JobRun): Promise<string> {
  const { context, lease, sandbox, provider, plan, reservedCredits } = run;
  const { session, userId, persist, fence } = context;
  const prepared = await prepareTurn(context, sandbox);
  const env: TurnEnv = {
    context,
    runtime: prepared.runtime,
    emit: createJobEmit({ sessionId: session.id, userId, persist, fence }, lease),
    signal: lease.controller.signal,
    provider,
    plan,
    effort: sessionEffort(session.effort),
    requestedModel: session.model,
  };
  const routed = await routeTurn(env, prepared, reservedCredits);
  const outcome =
    routed.blueprintOutcome?.kind === "ran"
      ? await verifyBlueprintRun(env, routed.blueprintOutcome.stopReason)
      : await runChatTurn(env, prepared, routed);
  const review = outcome.verificationPassed
    ? await reviewAndHandoff(env, {
        verifyResults: outcome.verifyResults,
        messages: prepared.messages,
        memorySection: prepared.memorySection,
      })
    : undefined;
  return finishTurn(env, { outcome, sandbox, lease, ...(review ? { review } : {}) });
}
