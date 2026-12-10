import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdirSync, rmSync } from "node:fs";
import { $ } from "bun";
import { FakeProvider } from "@repo/agent-core";
import { assertFenceCurrent, chargeUsage, enqueueJob, ledgerTotalForJob, markTurnCommitted, prisma, StaleLeaseError, startTurnRecord, type Job } from "@repo/db";
import { LocalSandboxProvider } from "@repo/sandbox";
import { sessionWorktreePath, WORKSPACES_DIR } from "@repo/workspace";
import { executeAgentJob } from "../src/worker";
import { adoptCommitIfPresent, worktreeHeadSha } from "../src/worker/replay-turn";

const STAMP = `idem-${Date.now()}`;
const CREDITS = 1_000_000;
const REPLAYS = 3;
const USAGE_CREDITS = 1_000;

describe("turn idempotency, fencing and the billing ledger (dev database, own rows only)", () => {
  const projectId = `pi${Date.now().toString(36)}`;
  let userId: string;
  let sessionId: string;
  let job: Job;
  let worktreeDir: string;

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { email: `${STAMP}@example.com`, hashPassword: "x", credits: CREDITS } });
    userId = user.id;
    await prisma.project.create({ data: { id: projectId, name: STAMP, workspacePath: projectId, userId } });
    sessionId = (await prisma.session.create({ data: { projectId } })).id;
    worktreeDir = sessionWorktreePath(projectId, sessionId);
    mkdirSync(worktreeDir, { recursive: true });
    await $`git -C ${worktreeDir} init -q && git -C ${worktreeDir} config user.email t@example.com && git -C ${worktreeDir} config user.name t`.quiet();
    await Bun.write(`${worktreeDir}/README.md`, "x\n");
    await $`git -C ${worktreeDir} add . && git -C ${worktreeDir} commit -q -m initial`.quiet();
    await prisma.message.create({ data: { sessionId, seq: 0, role: "user", type: "text", content: "Say hello." } });
    job = await enqueueJob({ sessionId, projectId });
  });

  afterAll(async () => {
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
    rmSync(worktreeDir, { recursive: true, force: true });
    rmSync(`${WORKSPACES_DIR}/${projectId}`, { recursive: true, force: true });
  });

  it("a takeover makes the old token stale: it cannot pass the fence, and cannot be charged", async () => {
    const stale = { jobId: job.id, fencingToken: job.fencingToken };
    await prisma.job.update({ where: { id: job.id }, data: { fencingToken: { increment: 1 } } });
    await expect(assertFenceCurrent(stale)).rejects.toBeInstanceOf(StaleLeaseError);
    const charge = chargeUsage({ purpose: "build_task", fence: stale, sequence: 0, userId, sessionId, credits: USAGE_CREDITS, inputTokens: 1, outputTokens: 1 });
    await expect(charge).rejects.toBeInstanceOf(StaleLeaseError);
    const ledger = await ledgerTotalForJob(job.id, prisma);
    const balance = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { credits: true } });
    expect([ledger.entryCount, Number(balance.credits)]).toEqual([0, CREDITS]);
    job = await prisma.job.findUniqueOrThrow({ where: { id: job.id } });
  });

  it("the same usage event can be charged only once (unique ledger key), and the balance moves once", async () => {
    const fence = { jobId: job.id, fencingToken: job.fencingToken };
    const input = { purpose: "build_task" as const, fence, sequence: 0, userId, sessionId, credits: USAGE_CREDITS, inputTokens: 10, outputTokens: 1 };
    const [first, second] = [await chargeUsage(input), await chargeUsage(input)];
    expect([first.kind, second.kind]).toEqual(["charged", "duplicate"]);
    const ledger = await ledgerTotalForJob(job.id, prisma);
    const balance = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { credits: true } });
    expect([ledger.entryCount, ledger.ledgerCredits, Number(balance.credits)]).toEqual([1, USAGE_CREDITS, CREDITS - USAGE_CREDITS]);
  });

  it("a crash between the git commit and the turn record is detected from the worktree and adopted", async () => {
    const fence = { jobId: job.id, fencingToken: job.fencingToken };
    const baseSha = await worktreeHeadSha(worktreeDir);
    const record = await startTurnRecord({ jobId: job.id, sessionId, projectId: job.projectId, baseSha });
    await Bun.write(`${worktreeDir}/hello.txt`, "hi\n");
    await $`git -C ${worktreeDir} add . && git -C ${worktreeDir} commit -q -m "agent: Say hello."`.quiet();
    const adopted = await adoptCommitIfPresent({ fence, record, worktreeDir });
    expect(adopted?.status).toBe("COMMITTED");
    expect(adopted?.commitSha).toBe(await worktreeHeadSha(worktreeDir));
  });

  it("replaying a committed turn several times adds no reply, no charge and no commit", async () => {
    const fence = { jobId: job.id, fencingToken: job.fencingToken };
    await markTurnCommitted(fence, {
      commitSha: await worktreeHeadSha(worktreeDir),
      stopReason: "completed",
      verificationPassed: false,
      verdict: "failed",
      verdictReason: "tsc failed",
      verifiedTreeHash: null,
      candidateIdentity: null,
      verifiedIdentity: null,
    });
    const before = { messages: await prisma.message.count({ where: { sessionId } }), ledger: (await ledgerTotalForJob(job.id, prisma)).entryCount };
    const sandboxProvider = new LocalSandboxProvider();
    const neverCalled = new FakeProvider([]);
    const results: string[] = [];
    for (let attempt = 0; attempt < REPLAYS; attempt += 1) {
      const current = await prisma.job.findUniqueOrThrow({ where: { id: job.id } });
      results.push((await executeAgentJob(current, sandboxProvider, async () => {}, neverCalled)).stopReason);
    }
    await sandboxProvider.destroyAll();
    const after = { messages: await prisma.message.count({ where: { sessionId } }), ledger: (await ledgerTotalForJob(job.id, prisma)).entryCount };
    const commits = (await $`git -C ${worktreeDir} log --pretty=%s`.text()).split("\n").filter((subject) => subject.startsWith("agent:")).length;
    expect(results).toEqual(Array(REPLAYS).fill("completed"));
    expect(after).toEqual(before);
    expect(commits).toBe(1);
  });
});
