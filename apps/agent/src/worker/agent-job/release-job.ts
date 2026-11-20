import { cancelFlagKey, del as cacheDel } from "@repo/cache";
import { isFenceCurrent, prisma, releaseHold } from "@repo/db";
import { createLogger } from "@repo/logger";
import type { Sandbox, SandboxProvider } from "@repo/sandbox";
import { publishStatus } from "../persist";
import { STALE_LEASE_STOP_REASON } from "../types";
import type { JobLease } from "./job-lease";
import type { JobContext } from "./types";

const log = createLogger("agent-job");
const MS_PER_SECOND = 1000;

export interface ReleaseInput {
  readonly context: JobContext;
  readonly lease: JobLease;
  readonly sandboxProvider: SandboxProvider;
  readonly sandbox: Sandbox;
  readonly sandboxStartedAt: number;
  readonly stopReason: string;
}

export async function releaseJob(input: ReleaseInput): Promise<void> {
  const { context, lease, sandboxProvider, sandbox, sandboxStartedAt, stopReason } = input;
  const { job, session, fence } = context;
  lease.stop();
  await releaseHold(job.id).catch((error: unknown) => {
    log.error("could not release credit hold", { jobId: job.id, err: error instanceof Error ? error.message : String(error) });
  });
  const isStillOwner = stopReason !== STALE_LEASE_STOP_REASON && (await isFenceCurrent(fence).catch(() => false));
  if (isStillOwner) publishStatus(session.id, stopReason === "fatalError" ? "ERROR" : "IDLE", undefined, stopReason);
  await sandboxProvider.destroy(sandbox.id);
  const sandboxSeconds = Math.round((Date.now() - sandboxStartedAt) / MS_PER_SECOND);
  if (isStillOwner) {
    await prisma.session
      .update({ where: { id: session.id }, data: { sandboxSeconds: { increment: sandboxSeconds } } })
      .catch(() => {});
  }
  await cacheDel(cancelFlagKey(session.id)).catch(() => {});
}
