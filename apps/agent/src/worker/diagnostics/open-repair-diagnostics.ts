import type { Tool } from "@repo/agent-core";
import { AppServerError, BrowserController, BrowserUnavailableError, createBrowserTools, startAppServer, type AppServer } from "@repo/browser";
import { redactSecrets } from "@repo/contracts";
import { resolveProjectAppEnv } from "../integrations";
import { createAppHttpRequestTool } from "./app-http-request";
import { createAppServerLogsTool } from "./app-server-logs";
import { createCheckDatabaseTool } from "./check-database";
import { createCheckEnvironmentTool } from "./check-environment";
import { MAX_DIAGNOSTIC_BROWSER_ACTIONS } from "./constants";

export interface RepairDiagnostics {
  readonly tools: readonly Tool[];
  readonly notes: readonly string[];
  close(): Promise<void>;
}

export interface DiagnosticsDeps {
  readonly appEnv: (projectId: string) => Promise<Readonly<Record<string, string>>>;
  readonly startDevServer: (worktreeDir: string, env: Readonly<Record<string, string>>) => Promise<AppServer>;
  readonly openController: typeof BrowserController.open;
}

export interface DiagnosticsParams {
  readonly worktreeDir: string;
  readonly projectId: string;
  readonly outputDir: string;
  readonly signal: AbortSignal;
}

const REAL_DEPS: DiagnosticsDeps = {
  appEnv: resolveProjectAppEnv,
  startDevServer: (worktreeDir, env) => startAppServer(worktreeDir, { env, mode: "dev" }),
  openController: (options) => BrowserController.open(options),
};

function redacting(tool: Tool, secrets: readonly string[]): Tool {
  return { ...tool, execute: async (args, ctx) => redactSecrets(await tool.execute(args, ctx), secrets) };
}

async function openBrowser(server: AppServer, params: DiagnosticsParams, deps: DiagnosticsDeps): Promise<BrowserController | string> {
  try {
    return await deps.openController({ allowedOrigins: [server.baseUrl], screenshotDir: params.outputDir, maxActions: MAX_DIAGNOSTIC_BROWSER_ACTIONS, signal: params.signal });
  } catch (error) {
    if (error instanceof BrowserUnavailableError) return `Browser tools are unavailable: ${error.message}`;
    throw error;
  }
}

export async function openRepairDiagnostics(params: DiagnosticsParams, deps: DiagnosticsDeps = REAL_DEPS): Promise<RepairDiagnostics> {
  const env = await deps.appEnv(params.projectId);
  const secrets = Object.values(env);
  const offline = [createCheckEnvironmentTool(params.worktreeDir, env), createCheckDatabaseTool(params.projectId)];
  let server: AppServer;
  try {
    server = await deps.startDevServer(params.worktreeDir, env);
  } catch (error) {
    if (!(error instanceof AppServerError)) throw error;
    return { tools: offline.map((tool) => redacting(tool, secrets)), notes: [`The app did not start in dev mode: ${redactSecrets(error.message, secrets)}`], close: async () => {} };
  }
  const browser = await openBrowser(server, params, deps).catch(async (error: unknown) => {
    await server.stop();
    throw error;
  });
  const browserTools = typeof browser === "string" ? [] : createBrowserTools(browser);
  const tools = [createAppHttpRequestTool(server.baseUrl, secrets), createAppServerLogsTool(server, secrets), ...browserTools, ...offline];
  return {
    tools: tools.map((tool) => redacting(tool, secrets)),
    notes: typeof browser === "string" ? [browser] : [],
    close: async () => {
      if (typeof browser !== "string") await browser.close();
      await server.stop();
    },
  };
}
