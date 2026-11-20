import { afterAll, describe, expect, it } from "bun:test";
import { chargeUsage, ensureHold, grantCredits, ledgerBalance, prisma } from "@repo/db";
import { executeRun, type ExecutableTask, type ExecutorOptions, type ExecutorPorts } from "orchestrator";
import { createRunWallet, dbWalletPorts, withAttemptAllowance } from "../src/run-wallet";

const TASK_COST_USD = 0.15;
const TASK_ESTIMATE_CENTS = 15;
const CREDITS_PER_USD = 1_000_000;
const createdUserIds: string[] = [];

const OPTIONS: ExecutorOptions = {
  maxConcurrent: 1,
  maxAttemptsPerTask: 1,
  budgetCents: 0,
  estimatedCostCents: TASK_ESTIMATE_CENTS,
  retryFailed: false,
};

interface Fixture {
  userId: string;
  sessionId: string;
  projectId: string;
  jobId: string;
}

async function seedJob(sessionId: string, projectId: string): Promise<string> {
  const job = await prisma.job.create({ data: { sessionId, projectId, fencingToken: 1, status: "RUNNING" } });
  return job.id;
}

async function seed(credits: number): Promise<Fixture> {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const user = await prisma.user.create({ data: { email: `wi-${stamp}@example.com`, hashPassword: "x", credits: 0 } });
  createdUserIds.push(user.id);
  await grantCredits({ userId: user.id, kind: "signup_grant", credits, idempotencyKey: `s-${stamp}` });
  const project = await prisma.project.create({ data: { name: "p", workspacePath: "/tmp/p", userId: user.id } });
  const session = await prisma.session.create({ data: { projectId: project.id } });
  return { userId: user.id, sessionId: session.id, projectId: project.id, jobId: await seedJob(session.id, project.id) };
}

function chain(length: number): ExecutableTask[] {
  return Array.from({ length }, (_, index) => ({
    id: `t${index}`,
    title: `t${index}`,
    status: "pending" as const,
    dependsOn: index === 0 ? [] : [`t${index - 1}`],
    owns: [`src/t${index}/**`],
    attemptsMade: 0,
  }));
}

function buildPorts(fixture: Fixture, afterTask?: (taskId: string) => Promise<void>): { ports: ExecutorPorts; started: string[] } {
  const wallet = createRunWallet({ ports: dbWalletPorts(fixture), taskCapUsd: 2 });
  const started: string[] = [];
  let sequence = 0;
  const ports: ExecutorPorts = {
    async runAttempt(input) {
      started.push(input.task.id);
      const attempt = await withAttemptAllowance(wallet, async (ceilingUsd) => {
        const spendUsd = Math.min(TASK_COST_USD, ceilingUsd ?? TASK_COST_USD);
        await chargeUsage({
          purpose: "build_task",
          fence: { jobId: fixture.jobId, fencingToken: 1 },
          sequence: sequence++,
          userId: fixture.userId,
          sessionId: fixture.sessionId,
          costUsd: spendUsd,
          credits: Math.ceil(spendUsd * CREDITS_PER_USD),
          inputTokens: 1,
          outputTokens: 1,
        });
        return { kind: "completed", costCents: Math.round(spendUsd * 100), costUsd: spendUsd } as const;
      });
      await afterTask?.(input.task.id);
      return attempt;
    },
    async verifyTask() {
      return { ok: true };
    },
    async setTaskStatus() {},
    async recordAttempt() {},
    now: () => Date.now(),
    remainingBudgetCents: () => wallet.remainingCents(),
  };
  return { ports, started };
}

afterAll(async () => {
  await prisma.billingEntry.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
});

describe("a build against a real wallet", () => {
  it("pauses before a task it cannot pay for and never takes the balance below zero", async () => {
    const fixture = await seed(0.4 * CREDITS_PER_USD);
    const { ports, started } = buildPorts(fixture);
    const summary = await executeRun(chain(4), ports, OPTIONS, new AbortController().signal);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: fixture.userId } });
    expect(summary.outcome).toBe("budget_exhausted");
    expect(started).toEqual(["t0", "t1"]);
    expect(user.credits).toBeGreaterThanOrEqual(0n);
  });

  it("does not start anything on a $0.05 wallet", async () => {
    const fixture = await seed(0.05 * CREDITS_PER_USD);
    const { ports, started } = buildPorts(fixture);
    const summary = await executeRun(chain(2), ports, OPTIONS, new AbortController().signal);
    expect(summary.outcome).toBe("budget_exhausted");
    expect(started).toEqual([]);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: fixture.userId } });
    expect(Number(user.credits)).toBe(0.05 * CREDITS_PER_USD);
  });

  it("keeps going when money is added during the run", async () => {
    const fixture = await seed(0.2 * CREDITS_PER_USD);
    const { ports, started } = buildPorts(fixture, async (taskId) => {
      if (taskId === "t0") {
        await grantCredits({ userId: fixture.userId, kind: "top_up", credits: CREDITS_PER_USD, idempotencyKey: `tu-${fixture.jobId}` });
      }
    });
    const summary = await executeRun(chain(4), ports, OPTIONS, new AbortController().signal);
    expect(summary.outcome).toBe("completed");
    expect(started).toHaveLength(4);
  });

  it("lets a second run reserve only what the first left", async () => {
    const fixture = await seed(CREDITS_PER_USD);
    const secondJobId = await seedJob(fixture.sessionId, fixture.projectId);
    const first = await ensureHold({ userId: fixture.userId, jobId: fixture.jobId, targetRemainingCredits: 800_000 });
    const other = await ensureHold({ userId: fixture.userId, jobId: secondJobId, targetRemainingCredits: 800_000 });
    expect(first.remainingCredits + other.remainingCredits).toBe(CREDITS_PER_USD);
  });

  it("ends with ledger usage, balance change and session cost all equal", async () => {
    const start = 0.5 * CREDITS_PER_USD;
    const fixture = await seed(start);
    const { ports } = buildPorts(fixture);
    await executeRun(chain(2), ports, OPTIONS, new AbortController().signal);
    const [user, session, ledger] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: fixture.userId } }),
      prisma.session.findUniqueOrThrow({ where: { id: fixture.sessionId } }),
      ledgerBalance(fixture.userId),
    ]);
    const spentCredits = start - Number(user.credits);
    expect(ledger.usedCredits).toBe(spentCredits);
    expect(ledger.balanceCredits).toBe(Number(user.credits));
    expect(Math.round(session.cost * CREDITS_PER_USD)).toBe(spentCredits);
  });
});
