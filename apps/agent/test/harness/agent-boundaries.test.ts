import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Tool } from "@repo/agent-core";
import { fenceTaskTools } from "@repo/blueprint";
import { latestProjectHandoff } from "@repo/db";
import { LocalSandboxProvider, type SandboxRuntime } from "@repo/sandbox";
import { ALL_TOOLS, guardTools } from "@repo/tools";
import { findShadowedRouteRoots } from "@repo/verify";
import { runHandoffAgent } from "../../src/worker/handoff-agent";
import { StepProvider, callTool, say } from "../support/step-provider";
import { createDbFixture, createFencedTurn, uniqueStamp, type DbFixture } from "./support/db-fixture";
import { commitAll, git, initRepo, writeFiles } from "./support/git-fixture";
import { CLEANUP_TIMEOUT_MS, HARNESS_TEMP_PREFIX, SETUP_TIMEOUT_MS, SHORT_TIMEOUT_MS, required, runCleanup } from "./support/lifecycle";
import { openLocalSandbox } from "./support/local-sandbox";

const LATE_WRITE_DELAY_S = 1;
const LATE_WRITE_WAIT_MS = 2_500;
type Fence = Parameters<typeof fenceTaskTools>[1];

function toolNamed(tools: readonly Tool[], name: string): Tool {
  const found = tools.find((tool) => tool.name === name);
  if (!found) throw new Error(`no ${name} tool`);
  return found;
}

describe("harness: agent boundaries (local sandbox, real git, real handoff agent)", () => {
  const provider = new LocalSandboxProvider();
  let dir = "";
  let sandbox: SandboxRuntime;
  let db: DbFixture | undefined;
  const fixture = () => required(db, "database fixture");

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), `${HARNESS_TEMP_PREFIX}bounds-`));
    await initRepo(dir);
    await writeFiles(dir, { "next.config.ts": "export default {};\n", "src/app/page.tsx": "export default function Page() { return null; }\n", "src/lib/shared.ts": "export const shared = 1;\n" });
    await commitAll(dir, "initial");
    sandbox = await openLocalSandbox(provider, dir);
    db = await createDbFixture(uniqueStamp("bounds"));
  }, SETUP_TIMEOUT_MS);

  afterAll(() => runCleanup([
    ["stop local sandboxes", () => provider.destroyAll()],
    ["delete fixture rows", () => db?.cleanup()],
    ["remove temp repo", () => rm(dir, { recursive: true, force: true })],
  ]), CLEANUP_TIMEOUT_MS);

  it("8. root app/ from write_file, bash or the handoff agent is refused, removed, and blocks the build", async () => {
    const tools = guardTools(ALL_TOOLS).tools;
    const ctx = { runtime: sandbox };
    await expect(toolNamed(tools, "write_file").execute({ path: "app/page.tsx", content: "x" }, ctx)).rejects.toThrow();
    await expect(toolNamed(tools, "bash").execute({ argv: ["sh", "-c", "mkdir -p app/memory && echo x > app/memory/PRD.md"] }, ctx)).rejects.toThrow();
    expect(existsSync(path.join(dir, "app"))).toBe(false);

    const fence = await createFencedTurn(fixture(), await git(dir, "rev-parse", "HEAD"));
    await runHandoffAgent({
      projectId: fixture().projectId,
      sessionId: fixture().sessionId,
      jobId: fence.jobId,
      verdict: "failed",
      openItems: ["/todos page-error"],
      sessionModel: "step-model",
      worktreeDir: dir,
      memory: "",
      verifyResults: [],
      testingNotes: "",
      provider: new StepProvider([
        () => callTool("write_file", { path: "app/memory/PRD.md", content: "# PRD" }),
        () => callTool("save_handoff", { content: "## Requested, not built\n- todos" }),
        () => say("Handoff saved"),
      ]),
      runtime: sandbox,
      emit: async () => {},
      signal: new AbortController().signal,
      persist: async () => undefined,
      publish: () => {},
    });
    expect(existsSync(path.join(dir, "app"))).toBe(false);
    expect((await latestProjectHandoff(fixture().projectId))?.content).toContain("Requested, not built");
    expect(await git(dir, "status", "--porcelain")).toBe("");

    await writeFiles(dir, { "app/page.tsx": "export default function Shadow() { return null; }\n" });
    expect(findShadowedRouteRoots(dir)?.message).toContain("every page returns 404");
    await rm(path.join(dir, "app"), { recursive: true, force: true });
  }, SHORT_TIMEOUT_MS);

  it("12. a parallel task's bash cannot change a dirty file it does not own; the other agent's edit survives exactly", async () => {
    const otherAgentEdit = "export const shared = 2;\n";
    await writeFile(path.join(dir, "src/lib/shared.ts"), otherAgentEdit);
    const fence: Fence = {
      ownedPrefixes: ["src/app/todos/"],
      check: (target) => (target.startsWith("src/app/todos/") ? { allowed: true, path: target } : { allowed: false, path: target, reason: "owned by another task" }),
    };
    const fenced = fenceTaskTools(guardTools(ALL_TOOLS).tools, fence);
    const command = "mkdir -p src/app/todos && echo 'export {};' > src/app/todos/page.tsx && echo 'export const shared = 3;' > src/lib/shared.ts && echo x > stray.txt";
    await expect(toolNamed(fenced.tools, "bash").execute({ argv: ["sh", "-c", command] }, { runtime: sandbox })).rejects.toThrow("changes were undone");
    expect(await readFile(path.join(dir, "src/lib/shared.ts"), "utf8")).toBe(otherAgentEdit);
    expect(existsSync(path.join(dir, "stray.txt"))).toBe(false);
    expect(await readFile(path.join(dir, "src/app/todos/page.tsx"), "utf8")).toBe("export {};\n");
    expect(fenced.restoreFailures()).toEqual([]);
  }, SHORT_TIMEOUT_MS);

  it("16. a background process started by bash is killed with the command and cannot write later", async () => {
    const bash = toolNamed(guardTools(ALL_TOOLS).tools, "bash");
    await bash.execute({ argv: ["sh", "-c", `(sleep ${LATE_WRITE_DELAY_S} && echo late > late.txt) & echo started`] }, { runtime: sandbox });
    await Bun.sleep(LATE_WRITE_WAIT_MS);
    expect(existsSync(path.join(dir, "late.txt"))).toBe(false);
  }, SHORT_TIMEOUT_MS);
});
