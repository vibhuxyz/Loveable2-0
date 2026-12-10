import { buildSystemPrompt, formatProjectMemory, type Message as CoreMessage } from "@repo/agent-core";
import { applyTheme, chosenThemeFromRows } from "@repo/blueprint";
import { ensureAuthSecret, importLegacyHandoff, loadProjectMemoryRows } from "@repo/db";
import { createLogger } from "@repo/logger";
import { SandboxRuntime, type Sandbox } from "@repo/sandbox";
import { JournaledRuntime } from "@repo/tools";
import { restoreWorkspace } from "../../recovery";
import { withSelectionApplied } from "../apply-selection";
import { migrateLegacyHandoff } from "../handoff-agent";
import { historyMessages } from "../history";
import { HostMirrorRuntime } from "../host-mirror-runtime";
import { keepPlatformEnvOutOfWorkspace } from "../keep-platform-env-out";
import { resetRevisions } from "../workspace-revision";
import { MUTATION_JOURNAL, blockOnUnrecoverable, recoverWorkspace, recoveryLogFields } from "../workspace-recovery";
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
  const journaled = new JournaledRuntime(new SandboxRuntime(sandbox), { sessionId: session.id, journal: MUTATION_JOURNAL, onUnrecoverable: blockOnUnrecoverable(worktreeDir) });
  const runtime = new HostMirrorRuntime(journaled, job.projectId, worktreeSessionId);
  const recovery = await recoverWorkspace({ runtime, sessionId: session.id, worktreeDir, isRetry: job.retryCount > 0, now: new Date() });
  log.info("recovered the workspace before the turn", { jobId: job.id, sessionId: session.id, ...recoveryLogFields(recovery) });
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
