import { requireAuth } from "@repo/auth";
import express from "express";
import { approvalRouter } from "../../src/routes/approval";
import { assetsRouter } from "../../src/routes/assets";
import { attachmentRouter } from "../../src/routes/attachment-routes";
import { blueprintRouter } from "../../src/routes/blueprint";
import { browserScreenshotsRouter } from "../../src/routes/browser-screenshots";
import { conversationRouter, streamRouter } from "../../src/routes/conversation";
import { devLogsRouter } from "../../src/routes/dev-logs";
import { emailRouter } from "../../src/routes/email-routes";
import { environmentRouter } from "../../src/routes/environment";
import { environmentTestRouter } from "../../src/routes/environment-tests";
import { filesRouter } from "../../src/routes/files";
import { gitRouter } from "../../src/routes/git";
import { integrationCardRouter } from "../../src/routes/integration-card-routes";
import { integrationManagementRouter } from "../../src/routes/integrations";
import { interactionsRouter } from "../../src/routes/interactions";
import { opsRouter } from "../../src/routes/ops";
import { planRouter } from "../../src/routes/plan";
import { planPreviewRouter } from "../../src/routes/plan-preview";
import { projectRouter } from "../../src/routes/project";
import { projectDatabaseRouter } from "../../src/routes/project-database";
import { promptRouter } from "../../src/routes/prompt";
import { sessionRouter } from "../../src/routes/session";
import { themeRouter } from "../../src/routes/theme";
import { unsplashRouter } from "../../src/routes/unsplash";
import { vercelRouter } from "../../src/routes/vercel";
import { bodyFor } from "./bodies";
import type { RouteDefinition } from "./route-table";

const REQUEST_TIMEOUT_MS = 5_000;
const BAD_REQUEST = 400;
const OK_STATUS = 200;
const RESPONSE_PREVIEW_CHARS = 200;

export function buildAuthenticatedApp(): express.Express {
  const app = express();
  app.use(express.json());
  app.use(streamRouter);
  app.use(requireAuth);
  const routers = [
    projectRouter, opsRouter, environmentRouter, environmentTestRouter, emailRouter, integrationCardRouter,
    integrationManagementRouter, interactionsRouter, projectDatabaseRouter, sessionRouter, conversationRouter,
    blueprintRouter, planRouter, devLogsRouter, planPreviewRouter, themeRouter, filesRouter, vercelRouter,
    promptRouter, gitRouter, approvalRouter, assetsRouter, attachmentRouter, browserScreenshotsRouter, unsplashRouter,
  ];
  for (const router of routers) app.use(router);
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(BAD_REQUEST).json({ error: error instanceof Error ? error.message : String(error) });
  });
  return app;
}

export async function call(baseUrl: string, route: RouteDefinition, path: string, token: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const hasBody = route.method !== "get" && route.method !== "delete";
    const response = await fetch(`${baseUrl}${path}`, {
      method: route.method.toUpperCase(),
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      ...(hasBody ? { body: JSON.stringify(bodyFor(route.method, route.path)) } : {}),
      signal: controller.signal,
    });
    if (response.status === OK_STATUS) return `${OK_STATUS}:${(await response.text()).slice(0, RESPONSE_PREVIEW_CHARS)}`;
    await response.body?.cancel();
    return String(response.status);
  } catch (error) {
    return error instanceof Error && error.name === "AbortError" ? "hung (no response)" : `error: ${String(error)}`;
  } finally {
    clearTimeout(timer);
  }
}

