import { buildSystemPrompt, formatProjectMemory, type Message as CoreMessage } from "@repo/agent-core";
import { applyTheme, chosenThemeFromRows } from "@repo/blueprint";
import { beginMutation, ensureAuthSecret, importLegacyHandoff, loadProjectMemoryRows, pendingMutations, purgeExpiredMutations, settleMutation } from "@repo/db";
import { createLogger } from "@repo/logger";
import { SandboxRuntime, type Sandbox } from "@repo/sandbox";
import { JournaledRuntime, recoverPendingMutations } from "@repo/tools";
import { restoreWorkspace } from "../../recovery";
import { withSelectionApplied } from "../apply-selection";
import { migrateLegacyHandoff } from "../handoff-agent";
import { historyMessages } from "../history";
import { HostMirrorRuntime } from "../host-mirror-runtime";
import { keepPlatformEnvOutOfWorkspace } from "../keep-platform-env-out";
import { resetRevisions } from "../workspace-revision";
import type { JobContext } from "./types";

const log = createLogger("agent-job");

export interface PreparedTurn {
  readonly runtime: HostMirrorRuntime;
  readonly chosenTheme: ReturnType<typeof chosenThemeFromRows>;
  readonly effectiveRows: Awaited<ReturnType<typeof withSelectionApplied>>;
  readonly memorySection: string;
  readonly messages: CoreMessage[];
}

export async function prepareTurn(context: JobContext, sandbox: Sandbox): Promise<PreparedTurn> {
  const { job, session, worktreeSessionId, worktreeDir, priorRows } = context;
  if (job.retryCount > 0) {
    const restored = await restoreWorkspace(sandbox, { remoteUrl: process.env.CHECKPOINT_REMOTE_URL });
    log.info("recovered requeued job", { jobId: job.id, sessionId: session.id, outcome: restored });
  }
  resetRevisions(worktreeDir);
  const journal = { begin: beginMutation, settle: settleMutation };
  const runtime = new HostMirrorRuntime(new JournaledRuntime(new SandboxRuntime(sandbox), session.id, journal), job.projectId, worktreeSessionId);
  const [pending] = await Promise.all([pendingMutations(session.id), purgeExpiredMutations(new Date())]);
  if (pending.length > 0) {
    const recovered = await recoverPendingMutations(runtime, journal, pending);
    log.info("recovered interrupted file writes", { jobId: job.id, sessionId: session.id, ...recovered });
  }
  if (job.retryCount > 0) {
    const reconciled = await runtime.flush();
    log.info("matched the host workspace to the sandbox after a retry", { jobId: job.id, outcome: reconciled.kind });
  }
  await Promise.all([keepPlatformEnvOutOfWorkspace({ projectId: job.projectId, worktreeSessionId }), ensureAuthSecret(job.projectId)]);
  const legacy = await migrateLegacyHandoff(runtime, { projectId: job.projectId, sessionId: session.id, importHandoff: importLegacyHandoff });
  if (legacy.imported.length > 0 || legacy.skipped.length > 0) log.info("moved legacy handoff files out of the workspace", { sessionId: session.id, ...legacy });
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
  return { runtime, chosenTheme, effectiveRows, memorySection, messages };
}
