import type { Provider } from "@repo/agent-core";
import { AGENT_LOOP_LIMITS } from "@repo/contracts";
import { prisma, type Job } from "@repo/db";
import { createLogger } from "@repo/logger";
import type { Sandbox, SandboxProvider } from "@repo/sandbox";
import { publishStatus } from "../persist";
import { reportSandboxStartFailure } from "../report-sandbox-start-failure";
import { STALE_LEASE_STOP_REASON, type AgentJobResult } from "../types";
import { handleJobFailure } from "./fail-job";
import { JobLease } from "./job-lease";
import { prepareJob } from "./prepare-job";
import { releaseJob } from "./release-job";
import { runJobTurn } from "./run-job-turn";
import type { JobContext } from "./types";
import { passWalletGate } from "./wallet-gate";

const log = createLogger("agent-job");

function resultFor(job: Job, stopReason: string): AgentJobResult {
  return { jobId: job.id, sessionId: job.sessionId, stopReason };
}

async function attachSandbox(context: JobContext, lease: JobLease, sandboxProvider: SandboxProvider): Promise<Sandbox | undefined> {
  const { job, session } = context;
  const sandbox = await sandboxProvider
    .create({
      projectId: job.projectId,
      workspaceDir: context.worktreeDir,
      maxWallClockMs: AGENT_LOOP_LIMITS.wallClockCapMs,
      onWallClockExceeded: () => lease.controller.abort(),
    })
    .catch((error: unknown) => reportSandboxStartFailure({ jobId: job.id, sessionId: session.id, error, persist: context.persist }));
  if (sandbox) log.info("job sandbox attached", { jobId: job.id, sessionId: session.id, projectId: job.projectId, sandboxId: sandbox.id });
  return sandbox;
}

export async function executeAgentJob(
  job: Job,
  sandboxProvider: SandboxProvider,
  renewLease: () => Promise<void>,
  provider?: Provider,
): Promise<AgentJobResult> {
  const prepared = await prepareJob(job);
  if (prepared.kind === "done") return prepared.result;
  const { context } = prepared;
  const gate = await passWalletGate(context);
  if (gate.kind === "blocked") return resultFor(job, gate.stopReason);

  await prisma.session.update({ where: { id: context.session.id }, data: { status: "RUNNING" } });
  publishStatus(context.session.id, "RUNNING", "Analyzing request…");
  const lease = new JobLease(context.session.id);
  const sandboxStartedAt = Date.now();
  lease.start(renewLease);
  const sandbox = await attachSandbox(context, lease, sandboxProvider).catch((error: unknown) => {
    lease.stop();
    throw error;
  });
  if (!sandbox || lease.isLost) {
    lease.stop();
    if (sandbox) await sandboxProvider.destroy(sandbox.id);
    return resultFor(job, lease.isLost ? STALE_LEASE_STOP_REASON : "fatalError");
  }

  let stopReason = "fatalError";
  try {
    stopReason = await runJobTurn({ context, lease, sandbox, provider, plan: gate.plan, reservedCredits: gate.reservedCredits });
  } catch (error) {
    stopReason = await handleJobFailure(context, lease, error);
  } finally {
    await releaseJob({ context, lease, sandboxProvider, sandbox, sandboxStartedAt, stopReason });
  }
  return resultFor(job, stopReason);
}
