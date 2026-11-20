import { isProviderCreditsDepleted, PROVIDER_CREDITS_DEPLETED_NOTICE, providerFor, resolveStopNotice } from "@repo/agent-core";
import { prisma, StaleLeaseError } from "@repo/db";
import { createLogger } from "@repo/logger";
import { STALE_LEASE_STOP_REASON } from "../types";
import type { JobLease } from "./job-lease";
import type { JobContext } from "./types";

const log = createLogger("agent-job");

async function reportCancelled(context: JobContext): Promise<void> {
  const notice = resolveStopNotice("cancelled");
  await prisma.session.update({ where: { id: context.session.id }, data: { status: "IDLE" } });
  await context.persist({
    role: "assistant",
    type: "text",
    content: notice.content,
    data: { stopReason: "cancelled" },
  });
}

async function reportFatal(context: JobContext, error: unknown): Promise<void> {
  const { job, session, persist } = context;
  const message = error instanceof Error ? error.message : String(error);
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

export async function handleJobFailure(context: JobContext, lease: JobLease, error: unknown): Promise<string> {
  if (error instanceof StaleLeaseError || lease.isLost) {
    log.warn("lease lost; stopping without writing or publishing a result", { jobId: context.job.id, sessionId: context.session.id });
    return STALE_LEASE_STOP_REASON;
  }
  if (lease.controller.signal.aborted) {
    await reportCancelled(context);
    return "cancelled";
  }
  await reportFatal(context, error);
  return "fatalError";
}
