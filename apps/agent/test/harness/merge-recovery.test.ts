import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { rm } from "node:fs/promises";
import type { TurnVerdict } from "@repo/contracts";
import { getTurnRecord, markTurnCommitted, prisma, type JobFenceRef } from "@repo/db";
import { projectRepoPath, sessionBranchName, sessionWorktreePath, workspacePath } from "@repo/workspace";
import { withMerge } from "../../src/worker/locks";
import { replayCommittedTurn } from "../../src/worker/replay-turn";
import { mergeVerified, type MergeDeps } from "../../src/worker/verified-merge";
import { createDbFixture, createFencedTurn, type DbFixture } from "./support/db-fixture";
import { addSessionWorktree, commitAll, git, initRepo, treeOf, writeFiles } from "./support/git-fixture";

const NOW = new Date("2026-12-10T12:00:00Z");

function deps(repoDir: string, reverify: MergeDeps["reverify"]): MergeDeps {
  return { withMergeLock: (task) => withMerge(repoDir, task), reverify, recordIntent: async () => {}, recordMerged: async () => {}, clearIntent: async () => {}, now: () => NOW };
}

describe("harness: merge recovery and moving main (real git, dev Postgres)", () => {
  let db: DbFixture;
  let repoDir = "";
  let worktreeDir = "";
  let baseSha = "";

  beforeAll(async () => {
    db = await createDbFixture(`harness-merge-${Date.now()}`);
    repoDir = projectRepoPath(db.projectId);
    worktreeDir = sessionWorktreePath(db.projectId, db.sessionId);
    await initRepo(repoDir);
    await writeFiles(repoDir, { "src/a.ts": "export const a = 1;\n", "src/b.ts": "export const b = 1;\n" });
    baseSha = await commitAll(repoDir, "base");
    await addSessionWorktree(repoDir, worktreeDir, sessionBranchName(db.sessionId));
  });

  afterAll(async () => {
    await db.cleanup();
    await rm(workspacePath(db.projectId), { recursive: true, force: true });
  });

  async function committedTurn(verdict: "failed" | "verified"): Promise<JobFenceRef> {
    await writeFiles(worktreeDir, { "src/a.ts": `export const a = ${Date.now()};\n` });
    const commitSha = await commitAll(worktreeDir, `agent: ${verdict}`);
    const fence = await createFencedTurn(db, baseSha);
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
    await replayCommittedTurn({ fence, record, sessionId: db.sessionId, projectId: db.projectId, worktreeSessionId: db.sessionId, worktreeDir, persist: async () => undefined });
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
  });

  it("11. when main advances after verification the merge tree is reverified; a failed reverify leaves main untouched", async () => {
    await writeFiles(worktreeDir, { "src/a.ts": "export const a = 'candidate';\n" });
    const candidateSha = await commitAll(worktreeDir, "agent: candidate");
    const verifiedTree = await treeOf(worktreeDir);
    await git(repoDir, "checkout", "-q", "main");
    await writeFiles(repoDir, { "src/b.ts": "export const b = 'main moved';\n" });
    const advancedMain = await commitAll(repoDir, "someone else merged");
    const request = { repoDir, candidateSha, verifiedTreeHash: verifiedTree, message: "merge candidate" };

    const reverified: string[] = [];
    const failed: TurnVerdict = { kind: "failed", reasons: ["build failed on the merged tree"] };
    const blocked = await mergeVerified(request, deps(repoDir, async (mergeSha) => {
      reverified.push(mergeSha);
      return { verdict: failed, tree: await treeOf(repoDir, mergeSha) };
    }));
    expect(blocked).toMatchObject({ kind: "blocked", verdict: { reason: "main-advanced-reverify-failed" } });
    expect(await git(repoDir, "rev-parse", "main")).toBe(advancedMain);
    expect(reverified).toHaveLength(1);
    expect(await treeOf(repoDir, reverified[0])).not.toBe(verifiedTree);

    const merged = await mergeVerified(request, deps(repoDir, async (mergeSha) => ({ verdict: { kind: "verified" }, tree: await treeOf(repoDir, mergeSha) })));
    expect(merged).toMatchObject({ kind: "merged", reverified: true });
    expect(await git(repoDir, "show", "main:src/b.ts")).toBe("export const b = 'main moved';");
    expect(await git(repoDir, "show", "main:src/a.ts")).toBe("export const a = 'candidate';");
  });
});
