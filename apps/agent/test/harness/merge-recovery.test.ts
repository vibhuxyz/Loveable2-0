import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { rm } from "node:fs/promises";
import { getTurnRecord, markTurnCommitted, prisma, type JobFenceRef } from "@repo/db";
import { projectRepoPath, sessionBranchName, sessionWorktreePath, workspacePath } from "@repo/workspace";
import { replayCommittedTurn } from "../../src/worker/replay-turn";
import { createDbFixture, createFencedTurn, uniqueStamp, type DbFixture } from "./support/db-fixture";
import { addSessionWorktree, commitAll, git, initRepo, treeOf, writeFiles } from "./support/git-fixture";
import { CLEANUP_TIMEOUT_MS, SETUP_TIMEOUT_MS, SHORT_TIMEOUT_MS, required, runCleanup } from "./support/lifecycle";

describe("harness: merge recovery after a crash (real git, test Postgres)", () => {
  let db: DbFixture | undefined;
  let repoDir = "";
  let worktreeDir = "";
  let baseSha = "";
  const fixture = () => required(db, "database fixture");

  beforeAll(async () => {
    db = await createDbFixture(uniqueStamp("merge"));
    repoDir = projectRepoPath(db.projectId);
    worktreeDir = sessionWorktreePath(db.projectId, db.sessionId);
    await initRepo(repoDir);
    await writeFiles(repoDir, { "src/a.ts": "export const a = 1;\n", "src/b.ts": "export const b = 1;\n" });
    baseSha = await commitAll(repoDir, "base");
    await addSessionWorktree(repoDir, worktreeDir, sessionBranchName(db.sessionId));
  }, SETUP_TIMEOUT_MS);

  afterAll(() => runCleanup([
    ["delete fixture rows", () => db?.cleanup()],
    ["remove project workspace", () => (db ? rm(workspacePath(db.projectId), { recursive: true, force: true }) : undefined)],
  ]), CLEANUP_TIMEOUT_MS);

  async function committedTurn(verdict: "failed" | "verified"): Promise<JobFenceRef> {
    await writeFiles(worktreeDir, { "src/a.ts": `export const a = ${Date.now()};\n` });
    const commitSha = await commitAll(worktreeDir, `agent: ${verdict}`);
    const fence = await createFencedTurn(fixture(), baseSha);
    await markTurnCommitted(fence, {
      commitSha,
      stopReason: "completed",
      verificationPassed: true,
      verdict,
      verdictReason: verdict === "failed" ? "page-error on /todos" : null,
      verifiedTreeHash: await treeOf(worktreeDir),
      candidateIdentity: null,
      verifiedIdentity: null,
    });
    return fence;
  }

  async function replay(fence: JobFenceRef): Promise<void> {
    const record = await getTurnRecord(fence.jobId);
    if (!record) throw new Error("turn record missing");
    await replayCommittedTurn({ fence, record, sessionId: fixture().sessionId, projectId: fixture().projectId, worktreeSessionId: fixture().sessionId, worktreeDir, persist: async () => undefined });
  }

  it("7. a replay after a crash between commit and merge enforces the same gate and merges at most once", async () => {
    const mainBefore = await git(repoDir, "rev-parse", "main");
    await replay(await committedTurn("failed"));
    expect(await git(repoDir, "rev-parse", "main")).toBe(mainBefore);

    const verifiedFence = await committedTurn("verified");
    await replay(verifiedFence);
    const mergedMain = await git(repoDir, "rev-parse", "main");
    expect(mergedMain).not.toBe(mainBefore);
    expect(await treeOf(repoDir, "main")).toBe(await treeOf(worktreeDir));
    const record = await prisma.turnRecord.findUniqueOrThrow({ where: { jobId: verifiedFence.jobId } });
    expect([record.status, record.mergeSha]).toEqual(["COMPLETED", mergedMain]);
    await replay(verifiedFence);
    expect(await git(repoDir, "rev-parse", "main")).toBe(mergedMain);
  }, SHORT_TIMEOUT_MS);
});
