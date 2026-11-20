import { afterAll, describe, expect, it } from "bun:test";
import { chargeUsage, ensureHold, grantCredits, holdRemainingCredits, ledgerBalance, prisma, releaseHold, spendableCredits } from "../src";

const createdUserIds: string[] = [];

interface Fixture {
  userId: string;
  sessionId: string;
  jobIds: string[];
}

async function seedUser(credits: number, jobCount: number): Promise<Fixture> {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const user = await prisma.user.create({ data: { email: `wallet-${stamp}@example.com`, hashPassword: "x", credits } });
  createdUserIds.push(user.id);
  await grantCredits({ userId: user.id, kind: "opening_balance", credits: Math.max(credits, 1), idempotencyKey: `open-${stamp}` });
  await prisma.user.update({ where: { id: user.id }, data: { credits } });
  const project = await prisma.project.create({ data: { name: "p", workspacePath: "/tmp/p", userId: user.id } });
  const session = await prisma.session.create({ data: { projectId: project.id } });
  const jobIds: string[] = [];
  for (let index = 0; index < jobCount; index += 1) {
    const job = await prisma.job.create({ data: { sessionId: session.id, projectId: project.id, fencingToken: 1, status: "RUNNING" } });
    jobIds.push(job.id);
  }
  return { userId: user.id, sessionId: session.id, jobIds };
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.billingEntry.deleteMany({ where: { userId: { in: createdUserIds } } });
});

describe("credit holds", () => {
  it("two jobs cannot reserve more than the balance", async () => {
    const { userId, jobIds } = await seedUser(1_000_000, 2);
    const [first, second] = jobIds as [string, string];
    const a = await ensureHold({ userId, jobId: first, targetRemainingCredits: 800_000 });
    const b = await ensureHold({ userId, jobId: second, targetRemainingCredits: 800_000 });
    expect(a.remainingCredits).toBe(800_000);
    expect(b.remainingCredits).toBe(200_000);
    expect(await spendableCredits(userId)).toBe(0);
  });

  it("racing reservations never exceed the balance", async () => {
    const { userId, jobIds } = await seedUser(1_000_000, 4);
    const holds = await Promise.all(jobIds.map((jobId) => ensureHold({ userId, jobId, targetRemainingCredits: 600_000 })));
    const total = holds.reduce((sum, hold) => sum + hold.remainingCredits, 0);
    expect(total).toBe(1_000_000);
  });

  it("charging consumes the hold and the balance together", async () => {
    const { userId, sessionId, jobIds } = await seedUser(1_000_000, 1);
    const jobId = jobIds[0] as string;
    await ensureHold({ userId, jobId, targetRemainingCredits: 500_000 });
    const fence = { jobId, fencingToken: 1 };
    await chargeUsage({ purpose: "build_task", fence, sequence: 0, userId, sessionId, costUsd: 0.1, credits: 100_000, inputTokens: 1, outputTokens: 1 });
    expect(await holdRemainingCredits(jobId)).toBe(400_000);
    expect(await spendableCredits(userId)).toBe(500_000);
  });

  it("a top-up during a run extends the hold", async () => {
    const { userId, jobIds } = await seedUser(300_000, 1);
    const jobId = jobIds[0] as string;
    expect((await ensureHold({ userId, jobId, targetRemainingCredits: 1_000_000 })).remainingCredits).toBe(300_000);
    await grantCredits({ userId, kind: "top_up", credits: 700_000, idempotencyKey: `topup-${jobId}` });
    expect((await ensureHold({ userId, jobId, targetRemainingCredits: 1_000_000 })).remainingCredits).toBe(1_000_000);
  });

  it("a released hold frees the balance for another job", async () => {
    const { userId, jobIds } = await seedUser(500_000, 2);
    const [first, second] = jobIds as [string, string];
    await ensureHold({ userId, jobId: first, targetRemainingCredits: 500_000 });
    await releaseHold(first);
    expect((await ensureHold({ userId, jobId: second, targetRemainingCredits: 500_000 })).remainingCredits).toBe(500_000);
  });
});

describe("credit grants and ledger", () => {
  it("a repeated top-up with the same key is added once", async () => {
    const { userId } = await seedUser(0, 0);
    const first = await grantCredits({ userId, kind: "top_up", credits: 250_000, idempotencyKey: `k-${userId}` });
    const second = await grantCredits({ userId, kind: "top_up", credits: 250_000, idempotencyKey: `k-${userId}` });
    expect(first.kind).toBe("granted");
    expect(second.kind).toBe("duplicate");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: userId } })).credits).toBe(250_000n);
  });

  it("a top-up beyond 32 bits is stored without error", async () => {
    const { userId } = await seedUser(0, 0);
    const result = await grantCredits({ userId, kind: "top_up", credits: 2_500_000_000, idempotencyKey: `big-${userId}` });
    expect(result).toEqual({ kind: "granted", creditsAfter: 2_500_000_000 });
  });

  it("rejects non-positive and fractional amounts", async () => {
    const { userId } = await seedUser(0, 0);
    expect((await grantCredits({ userId, kind: "top_up", credits: 0, idempotencyKey: "a" })).kind).toBe("rejected");
    expect((await grantCredits({ userId, kind: "top_up", credits: 1.5, idempotencyKey: "b" })).kind).toBe("rejected");
  });

  it("the balance equals ledger grants minus ledger usage", async () => {
    const { userId, sessionId, jobIds } = await seedUser(1_000_000, 1);
    const jobId = jobIds[0] as string;
    await grantCredits({ userId, kind: "top_up", credits: 400_000, idempotencyKey: `t-${userId}` });
    await ensureHold({ userId, jobId, targetRemainingCredits: 600_000 });
    const fence = { jobId, fencingToken: 1 };
    await chargeUsage({ purpose: "build_task", fence, sequence: 0, userId, sessionId, costUsd: 0.25, credits: 250_000, inputTokens: 1, outputTokens: 1 });
    await chargeUsage({ purpose: "build_task", fence, sequence: 1, userId, sessionId, costUsd: 0.05, credits: 50_000, inputTokens: 1, outputTokens: 1 });
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const ledger = await ledgerBalance(userId);
    expect(ledger.balanceCredits).toBe(Number(user.credits));
    expect(ledger.usedCredits).toBe(300_000);
  });
});

describe("edge cases", () => {
  it("a $0 usage event is skipped instead of crashing the run", async () => {
    const { userId, sessionId, jobIds } = await seedUser(500_000, 1);
    const jobId = jobIds[0] as string;
    const result = await chargeUsage({ purpose: "build_task", fence: { jobId, fencingToken: 1 }, sequence: 0, userId, sessionId, costUsd: 0, credits: 0, inputTokens: 0, outputTokens: 0 });
    expect(result).toMatchObject({ kind: "charged", creditsRemaining: 500_000 });
    expect(await prisma.billingEntry.count({ where: { userId, kind: "usage" } })).toBe(0);
  });

  it("a new user starts at zero until a ledger grant is written", async () => {
    const user = await prisma.user.create({ data: { email: `zero-${Date.now()}@example.com`, hashPassword: "x" } });
    createdUserIds.push(user.id);
    expect(user.credits).toBe(0n);
  });

  it("frees the hold of a job that crashed: requeued, or lease expired", async () => {
    const { userId, jobIds } = await seedUser(1_000_000, 2);
    const [queued, expired] = jobIds as [string, string];
    await ensureHold({ userId, jobId: queued, targetRemainingCredits: 400_000 });
    await ensureHold({ userId, jobId: expired, targetRemainingCredits: 400_000 });
    await prisma.job.update({ where: { id: queued }, data: { status: "QUEUED" } });
    await prisma.job.update({ where: { id: expired }, data: { leaseExpiresAt: new Date(Date.now() - 60_000) } });
    expect(await spendableCredits(userId)).toBe(1_000_000);
  });

  it("keeps the hold of a job that is alive", async () => {
    const { userId, jobIds } = await seedUser(1_000_000, 1);
    const jobId = jobIds[0] as string;
    await prisma.job.update({ where: { id: jobId }, data: { leaseExpiresAt: new Date(Date.now() + 60_000) } });
    await ensureHold({ userId, jobId, targetRemainingCredits: 400_000 });
    expect(await spendableCredits(userId)).toBe(600_000);
  });
});
