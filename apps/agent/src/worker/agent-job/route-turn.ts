import { OpenAiProvider, plannerModel } from "@repo/agent-core";
import { chosenThemeFromRows } from "@repo/blueprint";
import { isResumePrompt, type Attachment } from "@repo/contracts";
import { classify } from "@repo/decision-engine";
import type { Message } from "@repo/db";
import { createLogger } from "@repo/logger";
import { answersFromRows } from "../answers-from-rows";
import { approvedBlueprintIdFromRows } from "../approved-blueprint-id";
import { currentTurnRows, currentTurnText } from "../current-turn-text";
import { createFeatureCheckHandler } from "../feature-check";
import { isAutoImageChoice } from "../image-choice";
import { meterJobProvider } from "../job-wallet";
import { runBlueprintPath, type BlueprintPathOutcome } from "../run-blueprint-path";
import { autoRouteFields, runModelFor } from "../session-run-model";
import { shouldRunBlueprintPath } from "../should-run-blueprint";
import { freshStoredAnalysis } from "../stored-analysis";
import type { PreparedTurn } from "./prepare-turn";
import type { TurnEnv } from "./types";

const log = createLogger("agent-job");

export interface RoutedTurn {
  readonly sessionModel: string;
  readonly blueprintOutcome: BlueprintPathOutcome | undefined;
}

interface RouteBasis {
  readonly turnRows: readonly Message[];
  readonly approvedBlueprintId: ReturnType<typeof approvedBlueprintIdFromRows>;
  readonly storedAnalysis: Awaited<ReturnType<typeof freshStoredAnalysis>>;
  readonly sessionModel: string;
}

async function resolveBasis(env: TurnEnv): Promise<RouteBasis> {
  const { context, plan, effort, requestedModel } = env;
  const turnRows = currentTurnRows(context.priorRows);
  const approvedBlueprintId = approvedBlueprintIdFromRows(turnRows);
  const storedAnalysis = await freshStoredAnalysis(context.job.analysis, turnRows);
  const sessionModel = runModelFor({
    sessionModel: requestedModel,
    plan,
    profile: "coding",
    effort,
    ...(storedAnalysis ? { analysis: storedAnalysis } : {}),
  });
  log.info("routing analysis", {
    sessionId: context.session.id,
    reused: storedAnalysis !== undefined,
    sessionModel: requestedModel,
    runModel: sessionModel,
    effort,
  });
  return { turnRows, approvedBlueprintId, storedAnalysis, sessionModel };
}

function shouldPlanInDetail(env: TurnEnv, prepared: PreparedTurn, basis: RouteBasis): Promise<boolean> {
  const { provider, plan, emit, context, requestedModel } = env;
  const { effectiveRows } = prepared;
  return shouldRunBlueprintPath(
    {
      theme: chosenThemeFromRows(basis.turnRows),
      approvedBlueprintId: basis.approvedBlueprintId,
      analysis: basis.storedAnalysis,
      isResume: isResumePrompt(currentTurnText(effectiveRows)),
    },
    () =>
      classify(
        currentTurnText(effectiveRows),
        meterJobProvider(provider ?? new OpenAiProvider({ model: plannerModel({ plan, sessionModel: requestedModel }) }), { emit, sessionId: context.session.id, purpose: "planner" }),
      ),
  );
}

function featureCheckHandler(env: TurnEnv, prepared: PreparedTurn, runModel: string) {
  const { job, session, userId, worktreeDir, persist } = env.context;
  return createFeatureCheckHandler({
    projectId: job.projectId,
    sessionId: session.id,
    userId,
    jobId: job.id,
    worktreeDir,
    runtime: prepared.runtime,
    provider: env.provider ?? new OpenAiProvider({ model: runModel }),
    systemMessages: prepared.messages.slice(0, 1),
    emit: env.emit,
    persist,
  });
}

function startBlueprint(env: TurnEnv, prepared: PreparedTurn, basis: RouteBasis, reservedCredits: number): Promise<BlueprintPathOutcome> {
  const { context, plan, effort, requestedModel, emit } = env;
  const { job, session, userId, worktreeSessionId, persist } = context;
  const userRow = basis.turnRows.find((row) => row.role === "user");
  const turnAttachments = (userRow?.data as { attachments?: Attachment[] } | null | undefined)?.attachments;
  return runBlueprintPath({
    prompt: currentTurnText(prepared.effectiveRows),
    attachments: turnAttachments,
    projectId: job.projectId,
    sessionId: session.id,
    worktreeSessionId,
    model: requestedModel,
    credits: reservedCredits,
    userId,
    jobId: job.id,
    emit,
    userPlan: plan,
    theme: prepared.chosenTheme,
    runtime: prepared.runtime,
    signal: env.signal,
    persist,
    approvedBlueprintId: basis.approvedBlueprintId,
    isAutoImageChoice: isAutoImageChoice(basis.turnRows),
    answers: answersFromRows(basis.turnRows),
    onFeatureCheck: featureCheckHandler(env, prepared, basis.sessionModel),
    ...autoRouteFields(basis.storedAnalysis, effort),
  });
}

export async function routeTurn(env: TurnEnv, prepared: PreparedTurn, reservedCredits: number): Promise<RoutedTurn> {
  const basis = await resolveBasis(env);
  if (!(await shouldPlanInDetail(env, prepared, basis))) return { sessionModel: basis.sessionModel, blueprintOutcome: undefined };
  return { sessionModel: basis.sessionModel, blueprintOutcome: await startBlueprint(env, prepared, basis, reservedCredits) };
}
