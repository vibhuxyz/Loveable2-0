import { setDefaultTimeout, afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runAgentLoop, type AgentEvent, type Message } from "@repo/agent-core";
import { BrowserController, createBrowserTools } from "@repo/browser";
import { runBrowserAgent, type BrowserAgentDeps } from "../src/worker/browser-agent";
import { reviewAfterVerification } from "../src/worker/testing-agent";
import { callTool, lastToolResult, refIn, say, StepProvider, stubRuntime, type ProviderStep } from "./support/step-provider";

setDefaultTimeout(30_000);

const SAVE_PAGE = `<!doctype html><title>Notes</title><main><h1>Notes</h1>
<button type="button" id="save">Save note</button><p id="status" role="status"></p></main>
<script>document.getElementById("save").addEventListener("click", async () => {
const response = await fetch("/api/save", { method: "POST" });
document.getElementById("status").textContent = response.ok ? "Saved" : "Save failed";});</script>`;

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let workDir = "";
let isBackendFixed = false;

const budget = () => ({ maxIterations: 20, maxTokens: 100_000, maxCostUsd: 1, deadline: Date.now() + 60_000 });

function deps(): BrowserAgentDeps {
  return {
    startServer: async () => ({ baseUrl, serverErrors: () => "", logs: () => "", stop: async () => {} }),
    openController: (options) => BrowserController.open({ ...options, actionTimeoutMs: 2_000 }),
    mode: () => ({ isHeaded: false, slowMoMs: 0 }),
  };
}

beforeAll(async () => {
  workDir = await mkdtemp(join(tmpdir(), "aw-agent-browser-"));
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const { pathname } = new URL(request.url);
      if (pathname === "/api/save") return new Response("{}", { status: isBackendFixed ? 200 : 500 });
      return new Response(SAVE_PAGE, { headers: { "content-type": "text/html" } });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(async () => {
  await server.stop(true);
  await rm(workDir, { recursive: true, force: true });
});

function probeSteps(): ProviderStep[] {
  return [
    () => callTool("browser_navigate", { url: baseUrl }),
    (messages) => {
      expect(lastToolResult(messages)).toContain('Now at "Notes"');
      return callTool("browser_read_page", {});
    },
    (messages) => callTool("browser_click", { ref: refIn(lastToolResult(messages), "button", "Save note") }),
    (messages) => {
      expect(lastToolResult(messages)).toContain("OK: Clicked");
      return callTool("browser_get_page_text", {});
    },
    (messages) => say(lastToolResult(messages).includes("Save failed") ? "saw failure" : "saw success"),
  ];
}

describe("browser tools in the agent loop", () => {
  it("exposes sequential tools whose arguments are validated", async () => {
    const browser = await BrowserController.open({ allowedOrigins: [baseUrl], screenshotDir: workDir });
    try {
      const tools = createBrowserTools(browser);
      expect(tools.map((tool) => tool.name)).toContain("browser_form_input");
      expect(tools.every((tool) => tool.executionMode === "sequential")).toBe(true);
      const click = tools.find((tool) => tool.name === "browser_click");
      await expect(Promise.resolve().then(() => click?.execute({}, { runtime: stubRuntime }))).rejects.toThrow();
      const navigate = tools.find((tool) => tool.name === "browser_navigate");
      const refused = await navigate?.execute({ url: "https://example.com" }, { runtime: stubRuntime });
      expect(refused).toContain("FAILED (blocked-origin)");
      expect(refused).toContain("untrusted");
    } finally {
      await browser.close();
    }
  });

  it("gives the model each real browser result before it chooses the next action", async () => {
    isBackendFixed = false;
    const browser = await BrowserController.open({ allowedOrigins: [baseUrl], screenshotDir: workDir, actionTimeoutMs: 2_000 });
    const provider = new StepProvider(probeSteps());
    const events: AgentEvent[] = [];
    try {
      const stop = await runAgentLoop({
        messages: [{ role: "user", type: "text", content: "Test the page" }],
        tools: createBrowserTools(browser),
        provider,
        runtime: stubRuntime,
        emit: async (event) => void events.push(event),
        budget: budget(),
        signal: new AbortController().signal,
        sessionId: "s",
        usagePurpose: "testing",
      });
      expect(stop).toBe("completed");
      expect(provider.seen).toHaveLength(5);
      const finalText = events.filter((event) => event.type === "text_delta").map((event) => event.delta).join("");
      expect(finalText).toBe("saw failure");
      expect(browser.networkRequests(true).some((entry) => entry.status === 500)).toBe(true);
    } finally {
      await browser.close();
    }
  });

  it("repairs the backend, then re-verifies the repaired state in the browser", async () => {
    isBackendFixed = false;
    const verdict = (isFailure: boolean) => (messages: readonly Message[]) =>
      say(JSON.stringify(
        isFailure && lastToolResult(messages).includes("Save failed")
          ? { status: "fail", notes: "passed: page loads; failed: save; skipped: none", mustFix: ["Clicking Save note shows Save failed because /api/save returns 500"] }
          : { status: "pass", notes: "passed: save; failed: none; skipped: none", mustFix: [] },
      ));
    const walk = (isFailure: boolean): ProviderStep[] => [
      () => callTool("browser_navigate", { url: baseUrl }),
      () => callTool("browser_read_page", {}),
      (messages) => callTool("browser_click", { ref: refIn(lastToolResult(messages), "button", "Save note") }),
      () => callTool("browser_get_page_text", {}),
      verdict(isFailure),
    ];
    const provider = new StepProvider([...walk(true), ...walk(false)]);
    const persisted: string[] = [];
    let repairs = 0;
    const outcome = await reviewAfterVerification({
      projectId: "p",
      sessionId: "s",
      userId: "u",
      jobId: "job",
      worktreeDir: join(workDir, "not-a-repo"),
      verifyResults: [{ ok: true, check: "tsc", errors: [] }],
      sessionModel: "step-model",
      provider,
      runtime: stubRuntime,
      emit: async () => {},
      signal: new AbortController().signal,
      persist: async (fields) => void persisted.push(String(fields.content)),
      messages: [],
      browserEnabled: false,
      browserAgentEnabled: true,
      browserAgentDeps: deps(),
      reportDir: join(workDir, "report"),
      publish: () => {},
      repairTurn: async () => {
        repairs += 1;
        isBackendFixed = true;
        return true;
      },
    });
    expect(repairs).toBe(1);
    expect(outcome.repair).toBe("fixed");
    expect(outcome.remaining).toEqual([]);
    expect(persisted.some((line) => line.includes("Browser recheck passed"))).toBe(true);
    expect(persisted.filter((line) => line.startsWith("🌐 Browser agent drove a headless browser"))).toHaveLength(2);
    const shots = (await readdir(join(workDir, "report"))).filter((name) => name.endsWith(".png"));
    expect(shots.length).toBeGreaterThanOrEqual(4);
  });

  it("closes the browser and server when the review throws", async () => {
    let stopped = false;
    let controller: BrowserController | undefined;
    const failing: BrowserAgentDeps = {
      ...deps(),
      startServer: async () => ({ baseUrl, serverErrors: () => "", logs: () => "", stop: async () => void (stopped = true) }),
      openController: async (options) => (controller = await BrowserController.open(options)),
    };
    const run = runBrowserAgent(
      { worktreeDir: workDir, projectId: "p", outputDir: join(workDir, "fail"), sessionId: "s", phase: "verify", signal: new AbortController().signal, deps: failing, onActivity: () => {} },
      async () => {
        throw new Error("model exploded");
      },
    );
    await expect(run).rejects.toThrow("model exploded");
    expect(stopped).toBe(true);
    const after = await controller?.readPage();
    expect(after?.ok === false && after.code).toBe("closed");
  });

  it("reports unavailable instead of throwing when the app server cannot start", async () => {
    const { AppServerError } = await import("@repo/browser");
    const broken: BrowserAgentDeps = { ...deps(), startServer: async () => { throw new AppServerError("The app exited before it was ready"); } };
    const run = await runBrowserAgent(
      { worktreeDir: workDir, projectId: "p", outputDir: join(workDir, "none"), sessionId: "s", phase: "verify", signal: new AbortController().signal, deps: broken, onActivity: () => {} },
      async () => "unused",
    );
    expect(run).toEqual({ status: "unavailable", reason: "The app exited before it was ready" });
  });
});
