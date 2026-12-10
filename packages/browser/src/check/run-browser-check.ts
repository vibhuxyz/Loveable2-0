import { exploreApp } from "../explore";
import { listPageFiles } from "../routes";
import { AppServerError, startAppServer } from "../server";
import { BrowserUnavailableError, launchPlaywrightSession, type BrowserSession } from "../session";
import { planCheck } from "./plan-check";
import type { BrowserCheckOptions, BrowserCheckResult } from "./types";

const NO_PAGES_REASON = "The app has no pages to open";

export async function runBrowserCheck(options: BrowserCheckOptions): Promise<BrowserCheckResult> {
  const { workspaceDir, outputDir, launchSession = () => launchPlaywrightSession(options.live ? { live: options.live } : {}) } = options;
  const plan = planCheck({
    pageFiles: await listPageFiles(workspaceDir),
    ...(options.scope ? { scope: options.scope } : {}),
    ...(options.recheck ? { recheck: options.recheck } : {}),
  });
  if (!plan) return { status: "skipped", reason: NO_PAGES_REASON, cause: "no-pages" };

  let session: BrowserSession;
  try {
    session = await launchSession();
  } catch (error) {
    if (error instanceof BrowserUnavailableError) return { status: "skipped", reason: error.message, cause: "browser-unavailable" };
    throw error;
  }

  try {
    const server = await startAppServer(workspaceDir, options.appEnv ? { env: options.appEnv } : {});
    try {
      const report = await exploreApp({
        baseUrl: server.baseUrl,
        routes: plan.routes,
        session,
        outputDir,
        onActivity: options.live?.onActivity,
        viewports: plan.viewports,
        captureAll: plan.risk === "page",
      });
      const viewports = plan.viewports.map((viewport) => viewport.name);
      return {
        status: "checked",
        report,
        skippedRoutes: plan.skipped,
        risk: plan.risk,
        viewports,
        serverErrors: server.serverErrors(),
        ...(plan.smokeReason ? { smokeReason: plan.smokeReason } : {}),
      };
    } finally {
      await server.stop();
    }
  } catch (error) {
    if (error instanceof AppServerError) return { status: "app-failed", reason: error.message };
    throw error;
  } finally {
    await session.close();
  }
}
