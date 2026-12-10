import type { Tool } from "@repo/agent-core";
import {
  AppServerError,
  BrowserController,
  BrowserUnavailableError,
  createBrowserTools,
  startAppServer,
  type ActionRecord,
  type AppServer,
  type BrowserMode,
} from "@repo/browser";
import { createLogger } from "@repo/logger";
import { createLiveFrameWriter } from "../browser-live";
import { resolveProjectAppEnv } from "../integrations";
import { publishStatus } from "../persist";
import { browserModeFromEnv, type BrowserAgentPhase } from "./config";
import { MAX_BROWSER_ACTIONS } from "./constants";
import { browserBrief } from "./prompt";

const log = createLogger("browser-agent");

export interface BrowserAgentDeps {
  readonly startServer: (workspaceDir: string, projectId: string) => Promise<AppServer>;
  readonly openController: typeof BrowserController.open;
  readonly mode: () => BrowserMode;
}

const REAL_DEPS: BrowserAgentDeps = {
  startServer: async (workspaceDir, projectId) => startAppServer(workspaceDir, { env: await resolveProjectAppEnv(projectId) }),
  openController: (options) => BrowserController.open(options),
  mode: () => browserModeFromEnv(),
};

export interface BrowserAgentParams {
  readonly worktreeDir: string;
  readonly projectId: string;
  readonly outputDir: string;
  readonly sessionId: string;
  readonly phase: BrowserAgentPhase;
  readonly signal: AbortSignal;
  readonly deps?: BrowserAgentDeps;
  readonly onActivity?: (label: string) => void;
}

export interface BrowserAgentContext {
  readonly tools: Tool[];
  readonly brief: string;
}

export type BrowserAgentRun<T> =
  | { readonly status: "ran"; readonly value: T; readonly actions: readonly ActionRecord[]; readonly isHeaded: boolean }
  | { readonly status: "unavailable"; readonly reason: string };

function unavailableReason(error: unknown): string | undefined {
  if (error instanceof AppServerError || error instanceof BrowserUnavailableError) return error.message;
  return undefined;
}

export async function runBrowserAgent<T>(
  params: BrowserAgentParams,
  review: (context: BrowserAgentContext) => Promise<T>,
): Promise<BrowserAgentRun<T>> {
  const { worktreeDir, outputDir, sessionId, phase, signal } = params;
  const deps = params.deps ?? REAL_DEPS;
  const onActivity = params.onActivity ?? ((label: string) => publishStatus(sessionId, "RUNNING", `Browser: ${label}`));
  const mode = deps.mode();
  if (mode.note) log.warn(mode.note, { sessionId });
  const writer = createLiveFrameWriter(outputDir);
  let server: AppServer | undefined;
  let browser: BrowserController | undefined;
  try {
    server = await deps.startServer(worktreeDir, params.projectId);
    browser = await deps.openController({
      allowedOrigins: [server.baseUrl],
      screenshotDir: outputDir,
      isHeaded: mode.isHeaded,
      slowMoMs: mode.slowMoMs,
      maxActions: MAX_BROWSER_ACTIONS,
      signal,
      live: { onFrame: (jpeg) => writer.push(jpeg), onError: (reason) => log.warn("browser live view unavailable", { sessionId, reason }) },
      onActivity,
    });
    const value = await review({ tools: createBrowserTools(browser), brief: browserBrief(phase, server.baseUrl, MAX_BROWSER_ACTIONS) });
    return { status: "ran", value, actions: browser.actionLog(), isHeaded: mode.isHeaded };
  } catch (error) {
    const reason = unavailableReason(error);
    if (reason === undefined) throw error;
    log.warn("browser agent unavailable", { sessionId, reason });
    return { status: "unavailable", reason };
  } finally {
    await browser?.close();
    await server?.stop();
    await writer.idle();
  }
}
