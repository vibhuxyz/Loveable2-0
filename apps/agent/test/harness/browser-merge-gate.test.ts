import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { startAppServer, type BrowserCheckResult, type BrowserRecheck } from "@repo/browser";
import type { JobFenceRef } from "@repo/db";
import { LocalSandboxProvider } from "@repo/sandbox";
import { execInDir } from "@repo/tools";
import { projectRepoPath, sessionBranchName, sessionWorktreePath, workspacePath } from "@repo/workspace";
import { runBrowserCheckStep } from "../../src/worker/browser-check-step";
import { blockingFindings, createRepairTurn, runBrowserRepair } from "../../src/worker/browser-repair";
import { createAppHttpRequestTool, openRepairDiagnostics } from "../../src/worker/diagnostics";
import type { PersistFields } from "../../src/worker/persist";
import { workspaceCheckpoint } from "../../src/worker/repair-loop";
import { browserStatusOf, type BrowserStatus, type RepairStatus } from "../../src/worker/testing-agent";
import { decideVerdict } from "../../src/worker/turn-verdict";
import { mergeCandidate } from "../../src/worker/verified-merge";
import { runVerifyStep } from "../../src/worker/verify-step";
import { resetRevisions, revisionState, revisionVerdict, treeHashOf } from "../../src/worker/workspace-revision";
import { StepProvider, callTool, lastToolResult, say } from "../support/step-provider";
import { createDbFixture, createFencedTurn, type DbFixture } from "./support/db-fixture";
import { addSessionWorktree, commitAll, createTemplateApp, git, treeOf, writeFiles } from "./support/git-fixture";
import { openLocalSandbox, withoutMirror, type FlushableRuntime } from "./support/local-sandbox";
import { HARNESS_BUDGET } from "./support/scripted-loop";
import { BROKEN_TODOS, BUILD_BREAKING_TODOS, CROSS_ORIGIN_REDIRECT, FIXED_TODOS, REDIRECT_ROUTE, TODOS_PAGE } from "./support/todo-app";

const STEP_TIMEOUT_MS = 300_000;
const REPAIRED = { browser: "checked", repair: "fixed", remaining: [] } as const;

describe("harness: browser-verified merge gate (template app, real build, real browser)", () => {
  const provider = new LocalSandboxProvider();
  const rows: PersistFields[] = [];
  const persist = async (fields: PersistFields) => void rows.push(fields);
  let db: DbFixture;
  let fence: JobFenceRef;
  let repoDir = "";
  let worktreeDir = "";
  let runtime: FlushableRuntime;
  let failing: BrowserCheckResult | undefined;

  beforeAll(async () => {
    db = await createDbFixture(`harness-app-${Date.now()}`);
    repoDir = projectRepoPath(db.projectId);
    worktreeDir = sessionWorktreePath(db.projectId, db.sessionId);
    const baseSha = await createTemplateApp(repoDir);
    await addSessionWorktree(repoDir, worktreeDir, sessionBranchName(db.sessionId));
    await writeFiles(worktreeDir, { [TODOS_PAGE]: BROKEN_TODOS, [REDIRECT_ROUTE]: CROSS_ORIGIN_REDIRECT });
    runtime = withoutMirror(await openLocalSandbox(provider, worktreeDir));
    fence = await createFencedTurn(db, baseSha);
    resetRevisions(worktreeDir);
  }, STEP_TIMEOUT_MS);

  afterAll(async () => {
    await provider.destroyAll();
    await db.cleanup();
    await rm(workspacePath(db.projectId), { recursive: true, force: true });
  });

  const verify = () => runVerifyStep({ sessionId: db.sessionId, worktreeDir, maxAttempts: 1, history: [] });
  const check = (recheck?: BrowserRecheck) => runBrowserCheckStep({ projectId: db.projectId, sessionId: db.sessionId, worktreeDir, persist, ...(recheck ? { recheck } : {}) });
  const context = () => ({ fence, projectId: db.projectId, sessionId: db.sessionId, worktreeSessionId: db.sessionId, worktreeDir, persist });
  const mainSha = () => git(repoDir, "rev-parse", "main");

  function remainingOf(result: BrowserCheckResult | undefined): string[] {
    return result?.status === "checked" ? blockingFindings(result.report.findings).map((finding) => `${finding.route} ${finding.kind}`) : [];
  }

  async function verdictAfter(review: { readonly browser: BrowserStatus; readonly repair: RepairStatus; readonly remaining: readonly string[] }) {
    const verdict = decideVerdict({ compilePassed: true, compileReasons: [], review: { notes: "", isCancelled: false, ...review } });
    const current = await treeHashOf(worktreeDir);
    return revisionVerdict(verdict, revisionState(worktreeDir), current.ok ? current.treeHash : "");
  }

  function repairTurn(steps: ConstructorParameters<typeof StepProvider>[0]) {
    const scripted = new StepProvider(steps);
    const turn = createRepairTurn({
      messages: [],
      provider: scripted,
      runtime,
      emit: async () => {},
      signal: new AbortController().signal,
      sessionId: db.sessionId,
      userId: db.userId,
      jobId: fence.jobId,
      worktreeDir,
      budget: HARNESS_BUDGET(),
    });
    return { scripted, turn };
  }

  const checkpoint = () => workspaceCheckpoint(execInDir(worktreeDir), async () => (await verify()).passed);

  it("4. a failing browser check is not merged and main is unchanged", async () => {
    const before = await mainSha();
    expect((await verify()).passed).toBe(true);
    failing = await check();
    const kinds = failing?.status === "checked" ? blockingFindings(failing.report.findings).map((finding) => finding.kind) : [];
    expect(kinds).toContain("page-error");
    const verdict = await verdictAfter({ browser: browserStatusOf(true, failing), repair: "none", remaining: remainingOf(failing) });
    expect(verdict.kind).toBe("failed");
    const candidateSha = await commitAll(worktreeDir, "agent: broken todos");
    const outcome = await mergeCandidate(context(), { verdict, candidateSha, verifiedTreeHash: await treeOf(worktreeDir) });
    expect(outcome).toBeUndefined();
    expect(await mainSha()).toBe(before);
    expect(rows.at(-1)?.content).toContain("Not merged");
  }, STEP_TIMEOUT_MS);

  it("15. app_http_request reports a cross-origin redirect from the real app without following it", async () => {
    const server = await startAppServer(worktreeDir);
    try {
      const output = await createAppHttpRequestTool(server.baseUrl, []).execute({ path: "/go" }, { runtime });
      expect(output).toContain("redirect to another origin (https://accounts.example.com/login)");
      expect(output).not.toContain("leaked-token-value");
    } finally {
      await server.stop();
    }
  }, STEP_TIMEOUT_MS);

  it("6. a repair that breaks the build is rolled back to the exact prior content and not merged", async () => {
    const before = await mainSha();
    const { turn } = repairTurn([() => callTool("read_file", { path: TODOS_PAGE }), () => callTool("write_file", { path: TODOS_PAGE, content: BUILD_BREAKING_TODOS }), () => say("done")]);
    const outcome = await runBrowserRepair({ check: failing, issues: [], changedPaths: [TODOS_PAGE], persist, runRepairTurn: turn, recheck: check, checkpoint: checkpoint(), maxAttempts: 1 });
    expect(outcome).toBe("rolled-back");
    expect(await readFile(path.join(worktreeDir, TODOS_PAGE), "utf8")).toBe(BROKEN_TODOS);
    expect((await verdictAfter({ browser: "checked", repair: "rolled-back", remaining: remainingOf(failing) })).kind).toBe("failed");
    expect(await mainSha()).toBe(before);
  }, STEP_TIMEOUT_MS);

  it("5. a repair that reproduces first and fixes the page is verified and merged at the verified tree", async () => {
    const { scripted, turn } = repairTurn([
      () => callTool("app_http_request", { path: "/todos" }),
      () => callTool("read_file", { path: TODOS_PAGE }),
      () => callTool("write_file", { path: TODOS_PAGE, content: FIXED_TODOS }),
      () => say("fixed"),
    ]);
    const diagnostics = () => openRepairDiagnostics({ worktreeDir, projectId: db.projectId, outputDir: path.join(tmpdir(), `aw-harness-${db.sessionId}`), signal: new AbortController().signal });
    const outcome = await runBrowserRepair({ check: failing, issues: [], changedPaths: [TODOS_PAGE], persist, runRepairTurn: turn, recheck: check, checkpoint: checkpoint(), openDiagnostics: diagnostics, maxAttempts: 1 });
    expect(outcome).toBe("fixed");
    expect(lastToolResult(scripted.seen[1] ?? [])).toContain("GET /todos → 200");
    const verdict = await verdictAfter(REPAIRED);
    expect(verdict).toEqual({ kind: "verified" });
    const verifiedTree = revisionState(worktreeDir).compile?.treeHash ?? "";
    const candidateSha = await commitAll(worktreeDir, "agent: fix todos");
    expect(await treeOf(worktreeDir)).toBe(verifiedTree);
    const merged = await mergeCandidate(context(), { verdict, candidateSha, verifiedTreeHash: verifiedTree });
    expect(merged?.kind).toBe("merged");
    expect(await treeOf(repoDir, "main")).toBe(verifiedTree);
  }, STEP_TIMEOUT_MS);

  it("9. a file changed after the final check blocks the merge", async () => {
    await writeFile(path.join(worktreeDir, TODOS_PAGE), `${FIXED_TODOS}\nexport const late = true;\n`);
    const verdict = await verdictAfter(REPAIRED);
    expect(verdict).toMatchObject({ kind: "blocked", reason: "changed-after-verify" });
  }, STEP_TIMEOUT_MS);
});
