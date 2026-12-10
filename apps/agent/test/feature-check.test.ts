import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Provider } from "@repo/agent-core";
import type { ContractMismatch, FeatureCheckRequest } from "@repo/blueprint";
import type { BrowserCheckResult, Finding } from "@repo/browser";
import { createFeatureCheckHandler, type FeatureCheckDeps } from "../src/worker/feature-check";
import type { HostMirrorRuntime } from "../src/worker/host-mirror-runtime";

const BROKEN_LINK: Finding = { kind: "http-error", severity: "error", route: "/", viewport: "mobile", message: "Request returned 500: /api/todo" };
const WRONG_PATH: ContractMismatch = { kind: "unknown-endpoint", file: "src/app/page.tsx", detail: "calls /api/todos, which is not in src/contracts/endpoints.ts" };

function checked(findings: readonly Finding[]): BrowserCheckResult {
  return {
    status: "checked",
    report: { routes: ["/"], pagesChecked: 2, formsTested: 0, buttonsClicked: 0, findings, screenshots: [], pageShots: [], notes: [] },
    skippedRoutes: [],
    risk: "page",
    viewports: ["mobile", "desktop"],
    serverErrors: "MongoServerError: bad auth",
  };
}

function harness(checks: readonly BrowserCheckResult[], contractAfterRepair: readonly ContractMismatch[]) {
  const prompts: string[] = [];
  const queue = [...checks];
  const deps: FeatureCheckDeps = {
    projectId: "p",
    sessionId: "s",
    userId: "u",
    jobId: "j",
    worktreeDir: "/tmp/none",
    runtime: {} as HostMirrorRuntime,
    provider: {} as Provider,
    systemMessages: [],
    emit: () => undefined,
    persist: async () => undefined,
    browserCheck: async () => queue.shift(),
    repairTurn: async (prompt) => {
      prompts.push(prompt);
      return true;
    },
  };
  const request = (mismatches: readonly ContractMismatch[], allowRepair = true): FeatureCheckRequest => ({
    featureId: "entity-todo",
    label: "Todo management",
    routes: ["/"],
    mismatches,
    recheckContract: async () => contractAfterRepair,
    allowRepair,
    budget: { maxIterations: 1, maxTokens: 1, maxCostUsd: 1, deadline: 0 },
    signal: new AbortController().signal,
    fenceTools: (tools) => ({ tools: [...tools], restoreFailures: () => [] }),
  });
  return { handler: createFeatureCheckHandler(deps), prompts, request };
}

describe("feature check handler", () => {
  const savedBrowserCheck = process.env.BROWSER_CHECK;
  beforeAll(() => {
    process.env.BROWSER_CHECK = "true";
  });
  afterAll(() => {
    if (savedBrowserCheck === undefined) delete process.env.BROWSER_CHECK;
    else process.env.BROWSER_CHECK = savedBrowserCheck;
  });

  it("passes without a repair when the contract and the pages are fine", async () => {
    const { handler, prompts, request } = harness([checked([])], []);
    expect((await handler(request([]))).kind).toBe("passed");
    expect(prompts).toHaveLength(0);
  });

  it("repairs a contract mismatch once and passes when the recheck is clean", async () => {
    const { handler, prompts, request } = harness([checked([])], []);
    expect((await handler(request([WRONG_PATH]))).kind).toBe("passed");
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain("calls /api/todos");
  });

  it("puts browser findings, contract mismatches and server errors in one repair, then warns about what remains", async () => {
    const { handler, prompts, request } = harness([checked([BROKEN_LINK]), checked([BROKEN_LINK])], []);
    const verdict = await handler(request([WRONG_PATH]));
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain("calls /api/todos");
    expect(prompts[0]).toContain("MongoServerError: bad auth");
    expect(verdict.kind === "warned" && verdict.remaining[0]).toContain("Request returned 500");
  });

  it("fails when the contract still does not match after the repair", async () => {
    const { handler, request } = harness([checked([])], [WRONG_PATH]);
    const verdict = await handler(request([WRONG_PATH]));
    expect(verdict.kind === "failed" && verdict.problems[0]).toContain("/api/todos");
  });

  it("does not repair again on a retried attempt", async () => {
    const { handler, prompts, request } = harness([checked([])], []);
    expect((await handler(request([WRONG_PATH], false))).kind).toBe("failed");
    expect(prompts).toHaveLength(0);
  });

  it("warns when the app does not start", async () => {
    const { handler, request } = harness([{ status: "app-failed", reason: "exited with code 1" }], []);
    const verdict = await handler(request([]));
    expect(verdict.kind === "warned" && verdict.remaining[0]).toContain("did not start");
  });
});
