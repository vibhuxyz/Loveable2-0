import "../../src/env";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { requireAuth } from "@repo/auth";
import express from "express";
import { readdirSync, readFileSync, statSync } from "node:fs";
import type { Server } from "node:http";
import { join, relative, resolve } from "node:path";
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
import { planRouter } from "../../src/routes/plan";
import { planPreviewRouter } from "../../src/routes/plan-preview";
import { projectRouter } from "../../src/routes/project";
import { projectDatabaseRouter } from "../../src/routes/project-database";
import { promptRouter } from "../../src/routes/prompt";
import { sessionRouter } from "../../src/routes/session";
import { themeRouter } from "../../src/routes/theme";
import { unsplashRouter } from "../../src/routes/unsplash";
import { vercelRouter } from "../../src/routes/vercel";
import { parseRoutes, hasParameter, type RouteDefinition } from "./route-table";
import { bodyFor } from "./bodies";
import { resolvePath } from "./resolve-path";
import { removeTenancyFixture, seedTenancyFixture, type TenancyFixture } from "./seed";

const ROUTES_DIR = resolve(import.meta.dir, "../../src/routes");
const PUBLIC_ROUTE_SOURCES: ReadonlySet<string> = new Set(["auth.ts", "preview.ts", "integrations/runtime"]);
const REQUEST_TIMEOUT_MS = 5_000;
const TEST_TIMEOUT_MS = 180_000;
const NOT_FOUND = 404;
const BAD_REQUEST = 400;
const OK_STATUS = 200;
const RESPONSE_PREVIEW_CHARS = 200;
const EMPTY_LIST_BODY = "200:[]";
const EMPTY_LIST_ROUTES: ReadonlySet<string> = new Set(["GET /project/:projectId/sessions"]);

function listSourceFiles(directory: string): string[] {
  return readdirSync(directory)
    .sort()
    .flatMap((name) => {
      const fullPath = join(directory, name);
      if (statSync(fullPath).isDirectory()) return listSourceFiles(fullPath);
      return fullPath.endsWith(".ts") ? [fullPath] : [];
    });
}

function isPublicSource(file: string): boolean {
  const name = relative(ROUTES_DIR, file);
  return [...PUBLIC_ROUTE_SOURCES].some((entry) => name === entry || name.startsWith(`${entry}/`));
}

function collectProbeRoutes(): RouteDefinition[] {
  return listSourceFiles(ROUTES_DIR)
    .filter((file) => !isPublicSource(file))
    .flatMap((file) => parseRoutes(readFileSync(file, "utf8"), relative(ROUTES_DIR, file)))
    .filter(hasParameter);
}

function buildApp(): express.Express {
  const app = express();
  app.use(express.json());
  app.use(streamRouter);
  app.use(requireAuth);
  const routers = [
    projectRouter, environmentRouter, environmentTestRouter, emailRouter, integrationCardRouter,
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

async function call(baseUrl: string, route: RouteDefinition, path: string, token: string): Promise<string> {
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

describe("tenancy probe: user B calls every id-scoped route with user A's ids", () => {
  let server: Server;
  let baseUrl: string;
  let fixture: TenancyFixture;

  beforeAll(async () => {
    fixture = await seedTenancyFixture(Date.now());
    server = buildApp().listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  });

  afterAll(async () => {
    server.close();
    await removeTenancyFixture(fixture);
  });

  it("maps every id parameter to a seeded resource", () => {
    const unmapped = collectProbeRoutes()
      .map((route) => resolvePath(route.path, fixture.ids))
      .flatMap((result) => (result.kind === "unmapped" ? [result.parameter] : []));
    expect(unmapped).toEqual([]);
  });

  it("controls: the owner reaches their own project and session", async () => {
    const own = [
      { method: "get", path: `/project/${fixture.ids.projectId}`, source: "control" },
      { method: "get", path: `/session/${fixture.ids.sessionId}`, source: "control" },
    ] as const;
    const statuses = await Promise.all(own.map((route) => call(baseUrl, route, route.path, fixture.tokenA)));
    expect(statuses.map((status) => status.slice(0, 3))).toEqual(["200", "200"]);
  });

  it("answers 404 to user B on every route", async () => {
    const routes = collectProbeRoutes();
    expect(routes.length).toBeGreaterThan(40);
    const outcomes = await Promise.all(
      routes.map(async (route) => {
        const resolved = resolvePath(route.path, fixture.ids);
        if (resolved.kind === "unmapped") return `${route.method} ${route.path} unmapped`;
        const status = await call(baseUrl, route, resolved.path, fixture.tokenB);
        const label = `${route.method.toUpperCase()} ${route.path}`;
        const isNotFound = status === String(NOT_FOUND);
        const isEmptyList = EMPTY_LIST_ROUTES.has(label) && status === EMPTY_LIST_BODY;
        return isNotFound || isEmptyList ? undefined : `${label} (${route.source}) -> ${status}`;
      }),
    );
    expect(outcomes.filter((entry) => entry !== undefined)).toEqual([]);
  }, TEST_TIMEOUT_MS);
});
