import {
  buildSystemPrompt,
  formatProjectMemory,
  isProviderCreditsDepleted,
  OpenAiProvider,
  plannerModel,
  PROVIDER_CREDITS_DEPLETED_NOTICE,
  providerFor,
  resolveStopNotice,
  runAgentLoop,
  type Message as CoreMessage,
  type Provider,
} from "@repo/agent-core";
import {
  cancelFlagKey,
  del as cacheDel,
  get as cacheGet,
} from "@repo/cache";
import { loadMissingAssetsNotice } from "@repo/assets";
import { applyTheme, chosenThemeFromRows } from "@repo/blueprint";
import { AGENT_LOOP_LIMITS, creditsToUsd, isBalanceTooLow, isResumePrompt, loopSpendLimits, type Attachment, type VerificationResult } from "@repo/contracts";
import {
  assertFenceCurrent,
  getTurnRecord,
  isFenceCurrent,
  loadProjectMemoryRows,
  markTurnCommitted,
  markTurnCompleted,
  prisma,
  releaseHold,
  releaseSettledHolds,
  StaleLeaseError,
  startTurnRecord,
  type Job,
  type JobFenceRef,
} from "@repo/db";
import { classify, type VerifyOutcome } from "@repo/decision-engine";
import { createLogger } from "@repo/logger";
import { SandboxRuntime, type SandboxProvider } from "@repo/sandbox";
import { ALL_TOOLS, guardTools } from "@repo/tools";
import { sessionWorktreePath, worktreeSessionIdOf } from "@repo/workspace";
import { restoreWorkspace } from "../recovery";
import { answersFromRows } from "./answers-from-rows";
import { summarizeVerificationFailure } from "./verification-summary";
import { withSelectionApplied } from "./apply-selection";
import { approvedBlueprintIdFromRows } from "./approved-blueprint-id";
import { autoMergeSession } from "./auto-merge-session";
import { checkpointSession } from "./checkpoint";
import { currentTurnRows, currentTurnText } from "./current-turn-text";
import { createEmitAdapter } from "./emit-adapter";
import { hintMessageForTurn } from "./error-hints";
import { historyMessages } from "./history";
import { HostMirrorRuntime } from "./host-mirror-runtime";
import { isAutoImageChoice } from "./image-choice";
import { keepPlatformEnvOutOfWorkspace } from "./keep-platform-env-out";
import { createJobInteractiveTools } from "./interactive-tools";
import { createPersist, publishStatus } from "./persist";
import { recordTurnCommit } from "./record-turn-commit";
import { reportSandboxStartFailure } from "./report-sandbox-start-failure";
import { meterJobProvider, reserveForJob } from "./job-wallet";
import { runBlueprintPath } from "./run-blueprint-path";
import { shouldRunBlueprintPath } from "./should-run-blueprint";
import { freshStoredAnalysis } from "./stored-analysis";
import { adoptCommitIfPresent, isCommittedTurn, replayCommittedTurn, worktreeHeadSha } from "./replay-turn";
import { STALE_LEASE_STOP_REASON, type AgentJobResult } from "./types";
import { runHandoffAgent } from "./handoff-agent";
import { reviewAfterVerification } from "./testing-agent";
import { autoRouteFields, effortLoopBudget, runModelFor, sessionEffort } from "./session-run-model";
import { runVerifyStep } from "./verify-step";

const log = createLogger("agent-job");
const MAX_VERIFY_ATTEMPTS = 2;
// A backstop above the loop's own deadline: that deadline is cooperative
// (checked between iterations), so it can't catch a single call that never
// returns. This can, because it tears down the sandbox from the outside.
const CANCEL_POLL_MS = 1000;
const HEARTBEAT_MS = 5000;

export async function executeAgentJob(
  job: Job,
  sandboxProvider: SandboxProvider,
  renewLease: () => Promise<void>,
  provider?: Provider,
): Promise<AgentJobResult> {
  const session = await prisma.session.findUnique({
    where: { id: job.sessionId },
    include: { project: { select: { userId: true } } },
  });
  if (!session) {
    return { jobId: job.id, sessionId: job.sessionId, stopReason: "fatalError" };
  }
  const userId = session.project.userId;
  const fence: JobFenceRef = { jobId: job.id, fencingToken: job.fencingToken };

  const worktreeSessionId = worktreeSessionIdOf(session);
  const worktreeDir = sessionWorktreePath(job.projectId, worktreeSessionId);
  const storedTurn = await getTurnRecord(job.id);
  const previousTurn = storedTurn ? ((await adoptCommitIfPresent({ fence, record: storedTurn, worktreeDir })) ?? storedTurn) : null;
  if (isCommittedTurn(previousTurn)) {
    const replayedStopReason = await replayCommittedTurn({
      fence, record: previousTurn, sessionId: session.id, projectId: job.projectId, worktreeSessionId,
    }).catch((error: unknown) => (error instanceof StaleLeaseError ? STALE_LEASE_STOP_REASON : Promise.reject(error)));
    return { jobId: job.id, sessionId: job.sessionId, stopReason: replayedStopReason };
  }
  await assertFenceCurrent(fence);
  await startTurnRecord({ jobId: job.id, sessionId: session.id, baseSha: await worktreeHeadSha(worktreeDir) });

  const priorRows = await prisma.message.findMany({
    where: { sessionId: session.id },
    orderBy: { seq: "asc" },
  });
  const seqStart = (priorRows.at(-1)?.seq ?? -1) + 1;
  const persist = createPersist(session.id, seqStart, fence);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { credits: true, plan: true },
  });
  await releaseSettledHolds(userId);
  const reservedCredits = user ? await reserveForJob({ userId, jobId: job.id }) : 0;
  if (!user || isBalanceTooLow(reservedCredits)) {
    const hasBalanceHeldElsewhere = user !== null && !isBalanceTooLow(Number(user.credits));
    const notice = resolveStopNotice(hasBalanceHeldElsewhere ? "balanceReserved" : "outOfCredits");
    publishStatus(session.id, "IDLE", notice.detail, notice.stopReason);
    await persist({
      role: "assistant",
      type: "text",
      content: notice.content,
      data: { stopReason: notice.stopReason },
    });
    return { jobId: job.id, sessionId: job.sessionId, stopReason: notice.stopReason };
  }

  const requestedModel = session.model;
  const effort = sessionEffort(session.effort);
  await prisma.session.update({ where: { id: session.id }, data: { status: "RUNNING" } });
  publishStatus(session.id, "RUNNING", "Analyzing request…");

  const controller = new AbortController();
  const sandboxStartedAt = Date.now();

  const sandbox = await sandboxProvider
    .create({
      projectId: job.projectId,
      workspaceDir: worktreeDir,
      maxWallClockMs: AGENT_LOOP_LIMITS.wallClockCapMs,
      onWallClockExceeded: () => controller.abort(),
    })
    .catch((error: unknown) =>
      reportSandboxStartFailure({ jobId: job.id, sessionId: session.id, error, persist }),
    );
  if (!sandbox) {
    return { jobId: job.id, sessionId: job.sessionId, stopReason: "fatalError" };
  }
  log.info("job sandbox attached", {
    jobId: job.id,
    sessionId: session.id,
    projectId: job.projectId,
    sandboxId: sandbox.id,
  });

  let isStale = false;
  const loseLease = (): void => {
    isStale = true;
    controller.abort();
  };
  const heartbeat = setInterval(() => {
    renewLease().catch((error: unknown) => {
      if (error instanceof StaleLeaseError) loseLease();
    });
  }, HEARTBEAT_MS);

  const cancelPoll = setInterval(() => {
    cacheGet<boolean>(cancelFlagKey(session.id))
      .then((cancelled) => {
        if (cancelled) controller.abort();
      })
      .catch(() => {});
  }, CANCEL_POLL_MS);

  let stopReason = "fatalError";
  try {
    if (job.retryCount > 0) {
      const restored = await restoreWorkspace(sandbox, {
        remoteUrl: process.env.CHECKPOINT_REMOTE_URL,
      });
      log.info("recovered requeued job", { jobId: job.id, sessionId: session.id, outcome: restored });
    }
    const runtime = new HostMirrorRuntime(
      new SandboxRuntime(sandbox),
      job.projectId,
      worktreeSessionId,
    );
    await keepPlatformEnvOutOfWorkspace({ projectId: job.projectId, worktreeSessionId });
    const chosenTheme = chosenThemeFromRows(priorRows);
    if (chosenTheme) {
      const themed = await applyTheme(runtime, chosenTheme);
      log.info("applied chosen theme", { sessionId: session.id, theme: chosenTheme.id, written: themed });
    }
    const [effectiveRows, memoryRows] = await Promise.all([
      withSelectionApplied(priorRows, worktreeDir),
      loadProjectMemoryRows(job.projectId),
    ]);
    const memorySection = formatProjectMemory(memoryRows);
    log.info("project memory assembled", { sessionId: session.id, memoryBytes: Buffer.byteLength(memorySection, "utf8") });
    const systemPrompt = await buildSystemPrompt(runtime, { memorySection });
    const systemMessage: CoreMessage = { role: "user", type: "text", content: systemPrompt };
    const messages: CoreMessage[] = [systemMessage, ...historyMessages(effectiveRows)];

    const adapter = createEmitAdapter({ sessionId: session.id, userId, persist, fence });
    const emit: typeof adapter.emit = async (event) => {
      try {
        await adapter.emit(event);
      } catch (error) {
        if (!(error instanceof StaleLeaseError)) throw error;
        loseLease();
      }
    };

    let verificationPassed = false;
    let verifyGaveUp = false;
    let verifyResults: VerificationResult[] = [];

    const turnRows = currentTurnRows(priorRows);
    const approvedBlueprintId = approvedBlueprintIdFromRows(turnRows);
    const storedAnalysis = await freshStoredAnalysis(job.analysis, turnRows);
    const sessionModel = runModelFor({
      sessionModel: requestedModel,
      plan: user.plan,
      profile: "coding",
      effort,
      ...(storedAnalysis ? { analysis: storedAnalysis } : {}),
    });
    log.info("routing analysis", {
      sessionId: session.id,
      reused: storedAnalysis !== undefined,
      sessionModel: requestedModel,
      runModel: sessionModel,
      effort,
    });
    const planInDetail = await shouldRunBlueprintPath(
      { theme: chosenThemeFromRows(turnRows), approvedBlueprintId, analysis: storedAnalysis, isResume: isResumePrompt(currentTurnText(effectiveRows)) },
      () =>
        classify(
          currentTurnText(effectiveRows),
          meterJobProvider(provider ?? new OpenAiProvider({ model: plannerModel(user.plan) }), { emit, sessionId: session.id, purpose: "planner" }),
        ),
    );

    const userRow = turnRows.find((r) => r.role === "user");
    const turnAttachments = (userRow?.data as { attachments?: Attachment[] } | null | undefined)?.attachments;
    const blueprintOutcome = planInDetail
      ? await runBlueprintPath({
          prompt: currentTurnText(effectiveRows),
          attachments: turnAttachments,
          projectId: job.projectId,
          sessionId: session.id,
          worktreeSessionId,
          model: requestedModel,
          credits: reservedCredits,
          userId,
          jobId: job.id,
          emit,
          userPlan: user.plan,
          theme: chosenTheme,
          runtime,
          signal: controller.signal,
          persist,
          approvedBlueprintId,
          isAutoImageChoice: isAutoImageChoice(turnRows),
          answers: answersFromRows(turnRows),
          ...autoRouteFields(storedAnalysis, effort),
        })
      : undefined;

    if (blueprintOutcome?.kind === "ran") {
      stopReason = blueprintOutcome.stopReason;
      if (stopReason === "completed") {
        await runtime.flush();
        const verify = await runVerifyStep({
          sessionId: session.id,
          worktreeDir,
          maxAttempts: MAX_VERIFY_ATTEMPTS,
          history: [],
        });

        if (verify.passed) {
          verificationPassed = true;
          verifyResults = verify.results;
          const missingAssets = await loadMissingAssetsNotice(session.id);
          if (missingAssets) {
            await persist({ role: "assistant", type: "text", content: missingAssets });
          }
        } else {
          verifyGaveUp = true;
          stopReason = "fatalError";
          await persist({
            role: "assistant",
            type: "text",
            content: `❌ Built the plan, but verification found real errors. ${summarizeVerificationFailure(verify.results)}`.trim(),
            data: { stopReason: "fatalError", verification: verify.results },
          });
        }
      }
    } else {
      if (blueprintOutcome?.kind === "single-pass") {
        messages.push({ role: "user", type: "text", content: blueprintOutcome.brief });
      }
      const errorHints = await hintMessageForTurn(currentTurnText(effectiveRows), worktreeDir);
      if (errorHints.skipped.length > 0) log.info("error hints skipped", { sessionId: session.id, skipped: errorHints.skipped });
      if (errorHints.message) messages.push({ role: "user", type: "text", content: errorHints.message });
      const verifyHistory: VerifyOutcome[] = [];

      for (let attempt = 0; attempt <= MAX_VERIFY_ATTEMPTS; attempt++) {
        const deadlineAt = Date.now() + AGENT_LOOP_LIMITS.loopDeadlineMs;
        const interactiveTools = createJobInteractiveTools({
          projectId: job.projectId,
          sessionId: session.id,
          worktreeSessionId,
          signal: controller.signal,
          deadlineAt,
          persist,
        });
        const guard = guardTools([...ALL_TOOLS, ...interactiveTools]);
        const attemptCredits = await reserveForJob({ userId, jobId: job.id });
        stopReason = await runAgentLoop({
          usagePurpose: "chat",
          messages,
          tools: guard.tools,
          provider: provider ?? new OpenAiProvider({ model: sessionModel }),
          runtime,
          emit,
          budget: {
            ...effortLoopBudget(
              loopSpendLimits(attemptCredits),
              AGENT_LOOP_LIMITS.maxIterations,
              effort,
              creditsToUsd(attemptCredits),
            ),
            deadline: deadlineAt,
          },
          signal: controller.signal,
          sessionId: session.id,
        });
        log.info("run guard stats", { sessionId: session.id, attempt, ...guard.stats() });

        if (stopReason !== "completed") break;

        await runtime.flush();
        const verify = await runVerifyStep({
          sessionId: session.id,
          worktreeDir,
          maxAttempts: MAX_VERIFY_ATTEMPTS,
          history: verifyHistory,
        });

        if (verify.passed) {
          verificationPassed = true;
          verifyResults = verify.results;
          break;
        }

        if (!verify.shouldRetry) {
          verifyGaveUp = true;
          stopReason = "fatalError";
          await persist({
            role: "assistant",
            type: "text",
            content: verify.stuck
              ? `❌ Verification failed and the same errors came back, so I stopped. ${summarizeVerificationFailure(verify.results)} Retrying will not help until the failing code changes.`
              : `❌ Verification still failing after ${MAX_VERIFY_ATTEMPTS} attempts. ${summarizeVerificationFailure(verify.results)}`,
            data: { stopReason: "fatalError", verification: verify.results },
          });
          break;
        }

        messages.push({
          role: "user",
          type: "text",
          content: `Running verification checks on your changes found real errors — fix them, then\nstop. Do not describe the fix, make it with edit_file/write_file.\n\n${verify.outputText}`,
        });
        await persist({
          role: "user",
          type: "text",
          content: `Verification failed, retrying:\n${verify.outputText}`,
          data: { verificationRetry: true },
        });
      }
    }

    if (verificationPassed) {
      const review = await reviewAfterVerification({
        projectId: job.projectId,
        sessionId: session.id,
        userId,
        worktreeDir,
        verifyResults,
        sessionModel: requestedModel,
        plan: user.plan,
        effort,
        ...(provider ? { provider } : {}),
        runtime,
        emit,
        signal: controller.signal,
        persist,
        messages,
        jobId: job.id,
      });
      if (review.passed) {
        await runHandoffAgent({
          sessionId: session.id,
          sessionModel: requestedModel,
          plan: user.plan,
          effort,
          worktreeDir,
          memory: memorySection,
          verifyResults,
          testingNotes: review.notes,
          ...(provider ? { provider } : {}),
          runtime,
          emit,
          signal: controller.signal,
          persist,
        });
      }
    }

    if (stopReason !== "completed" && !verifyGaveUp) {
      const postRunUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { credits: true },
      });
      const notice = resolveStopNotice(stopReason, isBalanceTooLow(Number(postRunUser?.credits ?? 0n)));
      await persist({
        role: "assistant",
        type: "text",
        content: notice.content,
        data: { stopReason: notice.stopReason },
      });
      stopReason = notice.stopReason;
    }

    const triggeringPrompt = priorRows.at(-1)?.content ?? "";
    await runtime.flush();
    if (isStale) throw new StaleLeaseError(fence.jobId, fence.fencingToken);
    await assertFenceCurrent(fence);
    const turnCommit = await recordTurnCommit({ sessionId: session.id, worktreeDir, prompt: triggeringPrompt });
    log.info("turn commit", { sessionId: session.id, ...turnCommit });
    await markTurnCommitted(fence, {
      commitSha: turnCommit.kind === "committed" ? turnCommit.sha : null,
      stopReason,
      verificationPassed,
    });

    if (stopReason !== "fatalError") {
      try {
        await checkpointSession(sandbox, triggeringPrompt);

        if (verificationPassed) {
          const merge = await autoMergeSession(
            job.projectId,
            worktreeSessionId,
          );
          await persist({
            role: "assistant",
            type: "text",
            content: merge.merged
              ? "✅ Verified (typecheck + lint passed) and merged to main."
              : merge.conflict
                ? `⚠️ Verification passed, but the merge to main hit a conflict: ${merge.message}. Resolve it in the Diff tab.`
                : `⚠️ Verification passed, but merging to main failed: ${merge.message}. Try Merge in the Diff tab.`,
            data: { merge },
          });
        }
      } catch (err) {
        log.warn("post-run checkpoint failed", {
          jobId: job.id,
          sessionId: session.id,
          stopReason,
          err: err instanceof Error ? err.message : String(err),
        });
      }
    }

    await assertFenceCurrent(fence);
    await prisma.session.update({
      where: { id: session.id },
      data: { status: stopReason === "fatalError" ? "ERROR" : "IDLE" },
    });
    await markTurnCompleted(fence);
  } catch (err) {
    if (err instanceof StaleLeaseError || isStale) {
      stopReason = STALE_LEASE_STOP_REASON;
      log.warn("lease lost; stopping without writing or publishing a result", { jobId: job.id, sessionId: session.id });
    } else if (controller.signal.aborted) {
      stopReason = "cancelled";
      const notice = resolveStopNotice("cancelled");
      await prisma.session.update({ where: { id: session.id }, data: { status: "IDLE" } });
      await persist({
        role: "assistant",
        type: "text",
        content: notice.content,
        data: { stopReason: "cancelled" },
      });
    } else {
      stopReason = "fatalError";
      const message = err instanceof Error ? err.message : String(err);
      const providerCreditsDepleted = isProviderCreditsDepleted(message);
      log.error("job run failed", {
        jobId: job.id,
        sessionId: session.id,
        model: session.model,
        provider: providerFor(session.model),
        providerCreditsDepleted,
        message,
      });
      await prisma.session.update({ where: { id: session.id }, data: { status: "ERROR" } });
      await persist({
        role: "assistant",
        type: "text",
        content: providerCreditsDepleted
          ? PROVIDER_CREDITS_DEPLETED_NOTICE
          : `Something went wrong and the run stopped: ${message}`,
      });
    }
  } finally {
    clearInterval(heartbeat);
    clearInterval(cancelPoll);
    await releaseHold(job.id).catch((error: unknown) => {
      log.error("could not release credit hold", { jobId: job.id, err: error instanceof Error ? error.message : String(error) });
    });
    const isStillOwner = stopReason !== STALE_LEASE_STOP_REASON && (await isFenceCurrent(fence).catch(() => false));
    if (isStillOwner) publishStatus(session.id, stopReason === "fatalError" ? "ERROR" : "IDLE", undefined, stopReason);
    await sandboxProvider.destroy(sandbox.id);
    const sandboxSeconds = Math.round((Date.now() - sandboxStartedAt) / 1000);
    if (isStillOwner) {
      await prisma.session
        .update({ where: { id: session.id }, data: { sandboxSeconds: { increment: sandboxSeconds } } })
        .catch(() => {});
    }
    await cacheDel(cancelFlagKey(session.id)).catch(() => {});
  }

  return { jobId: job.id, sessionId: job.sessionId, stopReason };
}
