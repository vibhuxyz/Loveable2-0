import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { prisma } from "@repo/db";
import { createPrismaRunStore } from "orchestrator";

const STAMP = `runcredits-${Date.now()}`;
const FIRST_ATTEMPT_CREDITS = 170_800;
const SECOND_ATTEMPT_CREDITS = 12_300;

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
    runId = (await prisma.run.create({ data: { sessionId: session.id, blueprintVersion: 1, trigger: "INITIAL", budgetCredits: 1_000_000 } })).id;
  });

  afterAll(async () => {
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  });

  it("a run's spentCredits equals the sum of its attempts' costCredits, with no per-attempt cent rounding", async () => {
    const store = createPrismaRunStore({ client: prisma as never, modelName: "fake", now: () => Date.now() });
    const base = { taskId, durationMs: 1, status: "succeeded" as const };
    await store.recordAttempt(runId, { ...base, attemptNumber: 1, costCredits: FIRST_ATTEMPT_CREDITS });
    await store.recordAttempt(runId, { ...base, attemptNumber: 2, costCredits: SECOND_ATTEMPT_CREDITS });
    const run = await prisma.run.findUniqueOrThrow({ where: { id: runId } });
    const attempts = await prisma.taskAttempt.findMany({ where: { runId } });
    const attemptTotal = attempts.reduce((sum, attempt) => sum + attempt.costCredits, 0n);
    expect(run.spentCredits).toBe(attemptTotal);
    expect(Number(run.spentCredits)).toBe(FIRST_ATTEMPT_CREDITS + SECOND_ATTEMPT_CREDITS);
  });
});
