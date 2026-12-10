import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { contentSha256 } from "@repo/agent-core";
import { beginMutation, getTurnRecord, markTurnCommitted, prisma, type JobFenceRef } from "@repo/db";
import { LocalSandboxProvider } from "@repo/sandbox";
import { JournalConflictError, JournaledRuntime, mutationKey } from "@repo/tools";
import { projectRepoPath, sessionBranchName, sessionWorktreePath, workspacePath } from "@repo/workspace";
import { HostMirrorRuntime } from "../../src/worker/host-mirror-runtime";
import { replayCommittedTurn } from "../../src/worker/replay-turn";
import { MUTATION_JOURNAL, blockOnUnrecoverable, recoverWorkspace } from "../../src/worker/workspace-recovery";
import { resetRevisions, revisionState, revisionVerdict, treeHashOf } from "../../src/worker/workspace-revision";
import { createDbFixture, createFencedTurn, uniqueStamp, type DbFixture } from "./support/db-fixture";
import { addSessionWorktree, commitAll, git, initRepo, treeOf, writeFiles } from "./support/git-fixture";
import { CLEANUP_TIMEOUT_MS, HARNESS_TEMP_PREFIX, SETUP_TIMEOUT_MS, SHORT_TIMEOUT_MS, required, runCleanup } from "./support/lifecycle";
import { openLocalSandbox } from "./support/local-sandbox";

const COMMITTED = "export const a = 'committed';\n";
const INTENDED = "export const a = 'intended';\n";
const DRIFTED = "export const a = 'someone else';\n";
const TARGET = "src/a.ts";

describe("harness: unrecoverable journal conflicts block until reconciled (local sandbox, test Postgres)", () => {
  const provider = new LocalSandboxProvider();
  let db: DbFixture | undefined;
  let sandboxDir = "";
  let repoDir = "";
  let hostDir = "";
  let baseSha = "";
  const fixture = () => required(db, "database fixture");

  beforeAll(async () => {
    db = await createDbFixture(uniqueStamp("journal"));
    repoDir = projectRepoPath(db.projectId);
    hostDir = sessionWorktreePath(db.projectId, db.sessionId);
    await initRepo(repoDir);
    await writeFiles(repoDir, { [TARGET]: COMMITTED });
    baseSha = await commitAll(repoDir, "base");
    await addSessionWorktree(repoDir, hostDir, sessionBranchName(db.sessionId));
    sandboxDir = await mkdtemp(path.join(tmpdir(), `${HARNESS_TEMP_PREFIX}journal-sandbox-`));
    await git(tmpdir(), "clone", "-q", "-b", sessionBranchName(db.sessionId), hostDir, sandboxDir);
  }, SETUP_TIMEOUT_MS);

  afterAll(() => runCleanup([
    ["stop local sandboxes", () => provider.destroyAll()],
    ["delete fixture rows", () => db?.cleanup()],
    ["remove project workspace", () => (db ? rm(workspacePath(db.projectId), { recursive: true, force: true }) : undefined)],
    ["remove sandbox clone", () => rm(sandboxDir, { recursive: true, force: true })],
  ]), CLEANUP_TIMEOUT_MS);

  async function workerTurn() {
    const { sessionId, projectId } = fixture();
    resetRevisions(hostDir);
    const journaled = new JournaledRuntime(await openLocalSandbox(provider, sandboxDir), { sessionId, journal: MUTATION_JOURNAL, onUnrecoverable: blockOnUnrecoverable(hostDir) });
    const runtime = new HostMirrorRuntime(journaled, projectId, sessionId);
    const recovery = await recoverWorkspace({ runtime, sessionId, worktreeDir: hostDir, isRetry: false, now: new Date() });
    const tree = await treeHashOf(hostDir);
    const verdict = revisionVerdict({ kind: "verified" }, revisionState(hostDir), tree.ok ? tree.treeHash : "");
    return { runtime, recovery, verdict, violation: revisionState(hostDir).violation };
  }

  async function committedVerifiedTurn(file: string): Promise<JobFenceRef> {
    await writeFile(path.join(hostDir, file), `export const marker = ${Date.now()};\n`);
    await git(hostDir, "add", "--", file);
    await git(hostDir, "commit", "-q", "-m", `agent: ${file}`);
    const fence = await createFencedTurn(fixture(), baseSha);
    const commitSha = await git(hostDir, "rev-parse", "HEAD");
    await markTurnCommitted(fence, { commitSha, stopReason: "completed", verificationPassed: true, verdict: "verified", verdictReason: null, verifiedTreeHash: await treeOf(hostDir), candidateIdentity: null, verifiedIdentity: null });
    return fence;
  }

  async function replay(fence: JobFenceRef): Promise<string[]> {
    const rows: string[] = [];
    const record = await getTurnRecord(fence.jobId);
    if (!record) throw new Error("turn record missing");
    const { sessionId, projectId } = fixture();
    await replayCommittedTurn({ fence, record, sessionId, projectId, worktreeSessionId: sessionId, worktreeDir: hostDir, persist: async (fields) => void rows.push(fields.content) });
    return rows;
  }

  it("10b. an interrupted write that cannot be recovered blocks the verdict, the agent and replays, across a worker restart, until the file is restored", async () => {
    const { sessionId } = fixture();
    const expected = { kind: "sha256" as const, sha256: contentSha256(COMMITTED) };
    const postSha256 = contentSha256(INTENDED);
    await beginMutation({ mutationKey: mutationKey({ sessionId, path: TARGET, expected, postSha256 }), sessionId, path: TARGET, preVersion: expected.sha256, postSha256, content: INTENDED });
    await Promise.all([writeFile(path.join(sandboxDir, TARGET), DRIFTED), writeFile(path.join(hostDir, TARGET), DRIFTED)]);

    const first = await workerTurn();
    expect(first.recovery.recovered.conflicted).toEqual([TARGET]);
    expect(first.recovery.conflicts.blocking.map((conflict) => conflict.path)).toEqual([TARGET]);
    expect(first.verdict).toMatchObject({ kind: "blocked", reason: "workspace-out-of-sync" });
    await expect(first.runtime.writeFileIfMatch(TARGET, INTENDED, expected)).rejects.toBeInstanceOf(JournalConflictError);

    const mainBefore = await git(repoDir, "rev-parse", "main");
    expect((await replay(await committedVerifiedTurn("src/b.ts"))).at(-1)).toContain("Not merged");
    expect(await git(repoDir, "rev-parse", "main")).toBe(mainBefore);

    const restarted = await workerTurn();
    expect(restarted.verdict).toMatchObject({ kind: "blocked", reason: "workspace-out-of-sync" });

    await Promise.all([git(sandboxDir, "checkout", "--", TARGET), git(hostDir, "checkout", "--", TARGET)]);
    const reconciled = await workerTurn();
    expect(reconciled.recovery.conflicts).toEqual({ resolved: [TARGET], blocking: [] });
    expect(reconciled.violation).toBeUndefined();
    expect(await readFile(path.join(hostDir, TARGET), "utf8")).toBe(COMMITTED);
    const rows = await prisma.toolMutation.findMany({ where: { sessionId }, select: { status: true, resolvedSha256: true } });
    expect(rows).toEqual([{ status: "resolved", resolvedSha256: contentSha256(COMMITTED) }]);

    await replay(await committedVerifiedTurn("src/c.ts"));
    expect(await git(repoDir, "rev-parse", "main")).not.toBe(mainBefore);
  }, SHORT_TIMEOUT_MS * 2);
});
