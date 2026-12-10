import type { Runtime } from "@repo/agent-core";
import { contentSha256 } from "@repo/agent-core";
import { DEFAULT_DESIGN_BLOCK, type Entity } from "@repo/contracts";
import { describe, expect, test } from "bun:test";
import { checkFeatureContract } from "../src/feature-check/check-contract";
import { apiPathsIn } from "../src/feature-check/api-paths";
import { runFeatureCheckAttempt } from "../src/feature-check/run-feature-check";
import { sliceScope } from "../src/feature-check/slice-scope";
import type { FeatureCheckRequest } from "../src/feature-check/types";
import type { TaskDetail } from "../src/load-task-detail";
import { endpointManifest } from "@repo/admin-crud";

const TODO: Entity = { name: "Todo", fields: [{ name: "title", type: "String", required: true, unique: false }], relations: ["User"] };
const USER: Entity = { name: "User", fields: [{ name: "email", type: "String", required: true, unique: true }], relations: ["Todo"] };
const ENDPOINTS = endpointManifest([TODO, USER], { auth: "agent" });
const FULL_ROUTE = "export async function GET() {}\nexport async function POST() {}\n";
const ITEM_ROUTE = "export async function GET() {}\nexport async function PATCH() {}\nexport async function DELETE() {}\n";
const NOT_FOUND = Object.assign(new Error("missing"), { code: "ENOENT" });

function fakeRuntime(files: Record<string, string>): Runtime {
  const paths = Object.keys(files);
  return {
    readFile: async (path: string) => files[path] ?? Promise.reject(NOT_FOUND),
    writeFile: async () => undefined,
    writeFileIfMatch: async (_path: string, content: string) => ({ kind: "written" as const, sha256: contentSha256(content) }),
    listDir: async (directory: string) => paths.filter((path) => path.startsWith(`${directory}/`)).map((path) => path.slice(directory.length + 1)),
    exec: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
  };
}

function checkTask(reads: readonly string[]): TaskDetail {
  return {
    projectId: "project-1",
    type: "feature-check",
    title: "Check feature: Todo management",
    owns: ["feature:entity-todo"],
    reads: [...reads],
    acceptance: [],
    assetHints: [],
    assetSlots: [],
    entities: [TODO, USER],
    pages: [],
    features: ["auth"],
    design: DEFAULT_DESIGN_BLOCK,
    isModuleBuild: false,
  };
}

const BUDGET = { maxIterations: 1, maxTokens: 1, maxCostUsd: 1, deadline: 0 };
const OPEN_FENCE = { ownedPrefixes: [], check: (path: string) => ({ allowed: true as const, path }) };
const TODO_READS = ["src/app/api/todo/**", "src/app/page.tsx", "src/lib/owner.ts"];

describe("sliceScope", () => {
  test("finds the routes, API prefixes and UI files a check covers", () => {
    const scope = sliceScope(["src/app/login/page.tsx", "src/app/notes/[id]/page.tsx", "src/app/api/auth/**", "src/components/**", "env:AUTH_SECRET"]);
    expect(scope.routes).toEqual(["/login"]);
    expect(scope.apiPrefixes).toEqual(["/api/auth"]);
    expect(scope.uiDirs).toEqual(["src/components"]);
    expect(scope.uiFiles).toEqual(["src/app/login/page.tsx", "src/app/notes/[id]/page.tsx"]);
  });
});

describe("checkFeatureContract", () => {
  test("reports missing routes, missing methods and calls outside the contract", () => {
    const mismatches = checkFeatureContract({
      endpoints: ENDPOINTS,
      apiPrefixes: ["/api/todo"],
      routeSources: new Map([["src/app/api/todo/route.ts", "export async function GET() {}"], ["src/app/api/todo/[id]/route.ts", undefined]]),
      uiSources: new Map([["src/app/page.tsx", 'fetch("/api/todos"); fetch(`/api/todo/${id}`); fetch("/api/health")']]),
    });
    expect(mismatches.map((mismatch) => mismatch.kind).sort()).toEqual(["missing-method", "missing-route", "missing-route", "missing-route", "unknown-endpoint"]);
    expect(mismatches.find((mismatch) => mismatch.kind === "unknown-endpoint")?.detail).toContain("/api/todos");
  });

  test("reads template paths as parameters", () => {
    expect(apiPathsIn('fetch(`/api/todo/${todo.id}/`)')).toEqual(["/api/todo/[param]"]);
  });
});

describe("runFeatureCheckAttempt", () => {
  test("passes when the routes and pages match the contract", async () => {
    const runtime = fakeRuntime({ "src/app/api/todo/route.ts": FULL_ROUTE, "src/app/api/todo/[id]/route.ts": ITEM_ROUTE, "src/app/page.tsx": "todoApi.list()" });
    const attempt = await runFeatureCheckAttempt(checkTask(TODO_READS), runtime, { allowRepair: true, budget: BUDGET, signal: new AbortController().signal, fence: OPEN_FENCE });
    expect(attempt.kind).toBe("completed");
  });

  test("fails with the mismatches when no handler can repair them", async () => {
    const runtime = fakeRuntime({ "src/app/api/todo/route.ts": FULL_ROUTE, "src/app/page.tsx": 'fetch("/api/todos")' });
    const attempt = await runFeatureCheckAttempt(checkTask(TODO_READS), runtime, { allowRepair: true, budget: BUDGET, signal: new AbortController().signal, fence: OPEN_FENCE });
    expect(attempt.kind === "failed" && attempt.error).toContain("calls /api/todos");
  });

  test("hands the feature, its routes and its mismatches to the injected handler", async () => {
    const requests: FeatureCheckRequest[] = [];
    const runtime = fakeRuntime({ "src/app/api/todo/route.ts": FULL_ROUTE, "src/app/api/todo/[id]/route.ts": ITEM_ROUTE, "src/app/page.tsx": "" });
    const attempt = await runFeatureCheckAttempt(checkTask(TODO_READS), runtime, {
      allowRepair: false,
      fence: OPEN_FENCE,
      budget: BUDGET,
      signal: new AbortController().signal,
      handler: async (request) => {
        requests.push(request);
        return { kind: "warned", remaining: ["slow page"], costCredits: 3 };
      },
    });
    expect(attempt).toEqual({ kind: "completed", costCredits: 3 });
    expect(requests[0]).toMatchObject({ featureId: "entity-todo", label: "Todo management", routes: ["/"], mismatches: [], allowRepair: false });
  });
});
