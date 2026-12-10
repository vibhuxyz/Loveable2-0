import {
  OpenAiProvider,
  buildSystemPrompt,
  runAgentLoop,
  type AgentEventSink,
  type Budget,
  type Message,
  type Provider,
  type Runtime,
  type StopReason,
  type Tool,
} from "@repo/agent-core";
import type { EffortLevel, PlanId, TaskType } from "@repo/contracts";
import { createLogger } from "@repo/logger";
import type { WriteFence } from "@repo/planner";
import { ALL_TOOLS, guardTools } from "@repo/tools";
import type { FencedAttemptInput, GeneratedAttempt, TaskGenerator } from "orchestrator";
import { isUiTaskType, loadDesignSkills } from "./art-direction";
import { codingModelFor, codingProfileFor, withCodingBrief } from "./coding-agent";
import { buildTaskPrompt } from "./build-task-prompt";
import { buildRetryPrompt, isVerificationFailure } from "./retry-prompt";
import { generateContractAttempt } from "./contract-task";
import { featureCheckAttempt, isFeatureCheckType, type FeatureCheckHandler } from "./feature-check";
import { generateAdminCrudAttempt } from "./generate-admin-crud-attempt";
import { generateDataModelAttempt } from "./generate-data-model-attempt";
import { generateDeployAttempt } from "./generate-deploy-attempt";
import { generatePaymentAttempt } from "./generate-payment-attempt";
import { generatePublicApiAttempt } from "./generate-public-api-attempt";
import { generateSeedAttempt } from "./generate-seed-attempt";
import { generateSeoAttempt } from "./generate-seo-attempt";
import { generateThemeAttempt } from "./generate-theme-attempt";
import { loadTaskDetail, type TaskDetail } from "./load-task-detail";
import { taskTypeFromPrisma } from "./map-task-row";
import { fenceTaskTools, finishAttempt, providerChain, taskBudget, trackAttempt } from "./task-run";
import { runModuleTask, type ModuleAgentOptions } from "./module-build";
import { deliverPatterns } from "./patterns";
import { withAttemptAllowance, type RunWallet } from "./run-wallet";

const DETERMINISTIC_GENERATORS: Partial<
  Record<TaskType, (task: TaskDetail, runtime: Runtime) => Promise<GeneratedAttempt>>
> = {
  schema: generateDataModelAttempt,
  admin: generateAdminCrudAttempt,
  seo: generateSeoAttempt,
  deploy: generateDeployAttempt,
  theme: generateThemeAttempt,
  api: generatePublicApiAttempt,
  seed: generateSeedAttempt,
  payment: generatePaymentAttempt,
  contract: generateContractAttempt,
};

const log = createLogger("blueprint");
const EMPTY_SKILLS = { text: "", included: [] as string[], cut: [] as string[] };

export interface RunTaskGeneratorOptions {
  sessionId: string;
  model: string;
  plan: PlanId;
  runtime: Runtime;
  conversationEmit?: AgentEventSink;
  loadDetail?: (taskId: string) => Promise<TaskDetail>;
  providers?: readonly Provider[];
  extraTools?: readonly Tool[];
  complexity?: number;
  confidence?: number;
  intent?: string;
  effort?: EffortLevel;
  wallet?: RunWallet;
  onFeatureCheck?: FeatureCheckHandler;
}

async function withPatterns(task: TaskDetail, runtime: Runtime): Promise<string[]> {
  const before = await runtime.listDir(".");
  const delivery = await deliverPatterns(task, runtime, before);
  if (delivery.written.length === 0 && delivery.skipped.length === 0) return before;
  log.info("patterns delivered", { task: task.title, written: delivery.written, skipped: delivery.skipped });
  return delivery.written.length > 0 ? runtime.listDir(".") : before;
}

function moduleAgentOptions(options: RunTaskGeneratorOptions, model: string, signal: AbortSignal): ModuleAgentOptions {
  const { sessionId, plan, runtime, providers, conversationEmit, effort, wallet } = options;
  return {
    sessionId,
    model,
    plan,
    runtime,
    signal,
    ...(providers ? { providers } : {}),
    ...(conversationEmit ? { conversationEmit } : {}),
    ...(effort ? { effort } : {}),
    ...(wallet ? { wallet } : {}),
  };
}

function codingRoute(options: RunTaskGeneratorOptions) {
  return {
    plan: options.plan,
    ...(options.complexity !== undefined ? { complexity: options.complexity } : {}),
    ...(options.confidence !== undefined ? { confidence: options.confidence } : {}),
    ...(options.intent !== undefined ? { intent: options.intent } : {}),
    ...(options.effort !== undefined ? { effort: options.effort } : {}),
  };
}

async function taskMessages(task: TaskDetail, runtime: Runtime, previousError: string | undefined): Promise<Message[]> {
  const includeDesign = previousError !== undefined && !isVerificationFailure(previousError);
  const [, skills] = await Promise.all([
    withPatterns(task, runtime),
    includeDesign ? loadDesignSkills(task, previousError) : Promise.resolve(EMPTY_SKILLS),
  ]);
  if (skills.included.length > 0) log.info("design skills", { task: task.title, included: skills.included, cut: skills.cut });
  const systemPrompt = await buildSystemPrompt(runtime, {
    includeFileTree: false,
    includeReference: includeDesign,
    includeUiPrimitives: isUiTaskType(task.type),
  });
  const brief = codingProfileFor(task.type).brief;
  const taskPrompt = isVerificationFailure(previousError)
    ? buildRetryPrompt(task, previousError)
    : buildTaskPrompt(task, previousError, {
        includeDesign,
        ...(skills.text ? { skills: skills.text } : {}),
      });
  return [
    { role: "user", type: "text", content: systemPrompt },
    { role: "user", type: "text", content: withCodingBrief(brief, taskPrompt) },
  ];
}

interface CodingLoopInput {
  taskId: string;
  options: RunTaskGeneratorOptions;
  task: TaskDetail;
  chosenModel: string;
  previousError: string | undefined;
  signal: AbortSignal;
  ceilingUsd: number | undefined;
  fence: WriteFence;
}

async function runCodingLoop(input: CodingLoopInput): Promise<GeneratedAttempt> {
  const { taskId, options, task, chosenModel, previousError, signal, ceilingUsd, fence } = input;
  const { sessionId, plan, runtime, conversationEmit } = options;
  const { emit, totals } = trackAttempt(conversationEmit);
  const [primary, ...fallback] = options.providers ?? providerChain(chosenModel, plan);
  const guard = guardTools([...ALL_TOOLS, ...(options.extraTools ?? [])]);
  const fenced = fenceTaskTools(guard.tools, fence);
  const stopReason = await runAgentLoop({
    usagePurpose: "build_task",
    messages: await taskMessages(task, runtime, previousError),
    tools: fenced.tools,
    provider: primary ?? new OpenAiProvider({ model: chosenModel }),
    fallbackProviders: fallback,
    runtime,
    emit,
    budget: taskBudget(Date.now(), options.effort, ceilingUsd),
    signal,
    sessionId,
  });
  log.info("run guard stats", { sessionId, taskId, ...guard.stats() });
  const restoreFailures = fenced.restoreFailures();
  if (restoreFailures.length > 0) {
    return { kind: "failed", costCredits: totals.costCredits, error: `A command changed files outside this task and they could not be restored: ${restoreFailures.join("; ")}` };
  }
  return finishAttempt(stopReason, totals);
}

export function createRunTaskGenerator(options: RunTaskGeneratorOptions): TaskGenerator {
  const { sessionId, model, runtime, loadDetail = loadTaskDetail } = options;

  return {
    async generate(input: FencedAttemptInput): Promise<GeneratedAttempt> {
      const task = await loadDetail(input.task.id);
      const profile = codingProfileFor(task.type);
      const chosenModel = codingModelFor(profile, model, process.env, codingRoute(options));
      log.info("coding agent", {
        sessionId,
        taskId: input.task.id,
        type: task.type,
        agent: profile.label,
        model: chosenModel,
        sessionModel: model,
      });
      if (isFeatureCheckType(task.type)) return featureCheckAttempt(task, { ...options, handler: options.onFeatureCheck }, input);
      if (task.isModuleBuild) {
        const moduleAttempt = await runModuleTask(task, moduleAgentOptions(options, chosenModel, input.signal));
        if (moduleAttempt) return moduleAttempt;
      }
      const deterministicGenerator = DETERMINISTIC_GENERATORS[taskTypeFromPrisma(task.type)];
      if (deterministicGenerator) return deterministicGenerator(task, runtime);

      return withAttemptAllowance(options.wallet, (ceilingUsd) =>
        runCodingLoop({
          taskId: input.task.id,
          options,
          task,
          chosenModel,
          previousError: input.previousError,
          signal: input.signal,
          ceilingUsd,
          fence: input.fence,
        }),
      );
    },
  };
}
