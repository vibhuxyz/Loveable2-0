import "../../src/env";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { requireAuth } from "@repo/auth";
import express from "express";
import { readdirSync, readFileSync, statSync } from "node:fs";
import type { Server } from "node:http";
import { join, relative, resolve } from "node:path";
import { buildAuthenticatedApp, call } from "./harness";
import { parseRoutes, hasParameter, type RouteDefinition } from "./route-table";
import { bodyFor } from "./bodies";
import { resolvePath } from "./resolve-path";
import { removeTenancyFixture, seedTenancyFixture, type TenancyFixture } from "./seed";

const ROUTES_DIR = resolve(import.meta.dir, "../../src/routes");
const PUBLIC_ROUTE_SOURCES: ReadonlySet<string> = new Set(["auth.ts", "preview.ts", "integrations/runtime"]);
const TEST_TIMEOUT_MS = 180_000;
const NOT_FOUND = 404;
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

describe("tenancy probe: user B calls every id-scoped route with user A's ids", () => {
  let server: Server;
  let baseUrl: string;
  let fixture: TenancyFixture;

  beforeAll(async () => {
    fixture = await seedTenancyFixture(Date.now());
    server = buildAuthenticatedApp().listen(0);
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
