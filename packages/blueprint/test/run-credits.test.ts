import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { prisma } from "@repo/db";
import { createPrismaRunStore } from "orchestrator";

const STAMP = `runcredits-${Date.now()}`;
const FIRST_ATTEMPT_USD = 0.1708;
const SECOND_ATTEMPT_USD = 0.0123;

describe("run and attempt credit columns (dev database, own rows only)", () => {
  let userId: string;
  let runId: string;
  let taskId: string;

  beforeAll(async () => {
    userId = (await prisma.user.create({ data: { email: `${STAMP}@example.com`, hashPassword: "x" } })).id;
    const project = await prisma.project.create({ data: { name: STAMP, workspacePath: STAMP, userId } });
    const session = await prisma.session.create({ data: { projectId: project.id } });
    const blueprint = await prisma.blueprint.create({
      data: { sessionId: session.id, blueprintVersion: 1, intent: {}, stack: {}, entities: [], pages: [], features: [], theme: {} },
    });
    taskId = (await prisma.task.create({
      data: { blueprintId: blueprint.id, type: "SCAFFOLD", title: "t", dependsOn: [], owns: [], reads: [], riskTier: "LOW", capability: "CHEAP", verification: {} },
    })).id;
    runId = (await prisma.run.create({ data: { sessionId: session.id, blueprintVersion: 1, trigger: "INITIAL", budgetUsd: 1, budgetCredits: 1_000_000 } })).id;
  });

  afterAll(async () => {
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  });

  it("a run's spentCredits equals the sum of its attempts' costCredits, with no per-attempt cent rounding", async () => {
    const store = createPrismaRunStore({ client: prisma as never, modelName: "fake", now: () => Date.now() });
    const base = { taskId, durationMs: 1, status: "succeeded" as const };
    await store.recordAttempt(runId, { ...base, attemptNumber: 1, costCents: 17, costUsd: FIRST_ATTEMPT_USD });
    await store.recordAttempt(runId, { ...base, attemptNumber: 2, costCents: 1, costUsd: SECOND_ATTEMPT_USD });
    const run = await prisma.run.findUniqueOrThrow({ where: { id: runId } });
    const attempts = await prisma.taskAttempt.findMany({ where: { runId } });
    const attemptTotal = attempts.reduce((sum, attempt) => sum + attempt.costCredits, 0n);
    expect(run.spentCredits).toBe(attemptTotal);
    expect(Number(run.spentCredits)).toBe(170_800 + 12_300);
  });
});
