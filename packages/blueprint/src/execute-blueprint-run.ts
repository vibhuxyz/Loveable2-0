import { AGENT_LOOP_LIMITS, type EffortLevel, type PlanId } from "@repo/contracts";
import { workspaceRoot } from "@repo/contracts/files";
import { prisma } from "@repo/db";
import { createLogger } from "@repo/logger";
import { runBuild, runInstall, runLint, runTsc } from "@repo/verify";
import type { AgentEventSink, Runtime, Tool } from "@repo/agent-core";
import {
  createPostgresPorts,
  createPrismaRunStore,
  createWorkspaceVerifier,
  executeRun,
  ownedLintTarget,
  DEFAULT_MAX_ATTEMPTS_PER_TASK,
  DEFAULT_MAX_CONCURRENT_TASKS,
  type RunStore,
  type RunSummary,
  type WorkspaceVerifier,
} from "orchestrator";
import { estimateCostCredits, loadCostHistory } from "./cost-estimate";
import type { FeatureCheckHandler } from "./feature-check";
import { createRunTaskGenerator } from "./run-task-generator";
import { createRunWallet, dbWalletPorts } from "./run-wallet";

const log = createLogger("blueprint");

const RUN_FINAL_STATUS_BY_OUTCOME = {
  completed: "completed",
  partial: "failed",
  cancelled: "cancelled",
  budget_exhausted: "paused",
  provider_out_of_credit: "paused",
} as const;

export interface ExecuteBlueprintRunOptions {
  runId: string;
  sessionId: string;
  worktreeSessionId: string;
  projectId: string;
  model: string;
  plan: PlanId;
  userId: string;
  jobId: string;
  runtime: Runtime;
  onTaskStatus?: (taskId: string, status: string) => void;
  conversationEmit?: AgentEventSink;
  extraTools?: readonly Tool[];
  complexity?: number;
  confidence?: number;
  intent?: string;
  effort?: EffortLevel;
  onFeatureCheck?: FeatureCheckHandler;
}

function withTaskStatusNotifications(
  store: RunStore,
  onTaskStatus: (taskId: string, status: string) => void,
): RunStore {
  return {
    ...store,
    setTaskStatus: (taskId, status) => {
      onTaskStatus(taskId, status);
      return store.setTaskStatus(taskId, status);
    },
  };
}

async function taskEstimator(tasks: readonly { id: string }[]): Promise<(taskId: string) => number> {
  const [history, rows] = await Promise.all([
    loadCostHistory(),
    prisma.task.findMany({ where: { id: { in: tasks.map((task) => task.id) } }, select: { id: true, type: true } }),
  ]);
  const typeById = new Map(rows.map((row) => [row.id, row.type]));
  return (taskId) => estimateCostCredits(history, typeById.get(taskId));
}

function workspaceVerifier(workspaceDir: string): WorkspaceVerifier {
  return createWorkspaceVerifier(workspaceDir, {
    install: (cwd) => runInstall(cwd),
    typecheck: (cwd, signal) => runTsc(cwd, signal),
    lint: (cwd, paths, signal) => runLint(cwd, { paths, signal }),
    build: (cwd) => runBuild(cwd),
    lintTarget: ownedLintTarget,
  });
}

export async function executeBlueprintRun(
  options: ExecuteBlueprintRunOptions,
  signal: AbortSignal,
): Promise<RunSummary | undefined> {
  const {
    runId,
    sessionId,
    worktreeSessionId,
    projectId,
    model,
    plan,
    userId,
    jobId,
    runtime,
    onTaskStatus,
    conversationEmit,
  } = options;
  const baseStore = createPrismaRunStore({ client: prisma, modelName: model, now: () => Date.now() });
  const store = onTaskStatus ? withTaskStatusNotifications(baseStore, onTaskStatus) : baseStore;
  const run = await store.loadRun(runId);
  if (!run) {
    log.error("blueprint run not found at execution time", { runId });
    return undefined;
  }

  await store.startRun(runId);
  const wallet = createRunWallet({
    ports: dbWalletPorts({ userId, jobId }),
    taskCapUsd: AGENT_LOOP_LIMITS.maxTaskCostUsd,
  });
  const [budgetCredits, estimateCreditsFor] = await Promise.all([wallet.remainingCredits(), taskEstimator(run.tasks)]);

  const generator = createRunTaskGenerator({
    sessionId,
    model,
    plan,
    runtime,
    conversationEmit,
    wallet,
    extraTools: options.extraTools,
    ...(options.complexity !== undefined ? { complexity: options.complexity } : {}),
    ...(options.confidence !== undefined ? { confidence: options.confidence } : {}),
    ...(options.intent !== undefined ? { intent: options.intent } : {}),
    ...(options.effort !== undefined ? { effort: options.effort } : {}),
    ...(options.onFeatureCheck ? { onFeatureCheck: options.onFeatureCheck } : {}),
  });
  const workspaceDir = workspaceRoot(projectId, worktreeSessionId);
  const verifier = workspaceVerifier(workspaceDir);
  const ports = createPostgresPorts({
    runId,
    store,
    generator,
    verifier,
    now: () => Date.now(),
    remainingBudgetCredits: () => wallet.remainingCredits(),
  });

  const summary = await executeRun(
    run.tasks,
    ports,
    {
      maxConcurrent: DEFAULT_MAX_CONCURRENT_TASKS,
      maxAttemptsPerTask: DEFAULT_MAX_ATTEMPTS_PER_TASK,
      budgetCredits,
      estimatedCostCredits: 0,
      estimateCreditsFor,
      retryFailed: true,
    },
    signal,
  );

  await store.finishRun(runId, { status: RUN_FINAL_STATUS_BY_OUTCOME[summary.outcome] });
  return summary;
}
