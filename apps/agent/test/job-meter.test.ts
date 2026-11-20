import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { FakeProvider, costUsd, type Provider } from "@repo/agent-core";
import { usdToCredits } from "@repo/contracts";
import { ensureHold, grantCredits, holdRemainingCredits, prisma } from "@repo/db";
import { createEmitAdapter } from "../src/worker/emit-adapter";
import { meterJobProvider } from "../src/worker/job-wallet";

const STAMP = `jobmeter-${Date.now()}`;
const MODEL = "gpt-5.4-mini";
const STARTING_CREDITS = 1_000_000;
const HOLD_CREDITS = 500_000;
const USAGE = { inputTokens: 2_000, outputTokens: 800 };
const PLANNER_CREDITS = usdToCredits(costUsd(MODEL, USAGE));

describe("a metered planner call inside a job", () => {
  let userId: string;
  let sessionId: string;
  let jobId: string;

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { email: `${STAMP}@example.com`, hashPassword: "x" } });
    userId = user.id;
    await grantCredits({ userId, kind: "opening_balance", credits: STARTING_CREDITS, idempotencyKey: `open-${STAMP}` });
    const project = await prisma.project.create({ data: { name: STAMP, workspacePath: STAMP, userId } });
    sessionId = (await prisma.session.create({ data: { projectId: project.id } })).id;
    jobId = (await prisma.job.create({ data: { sessionId, projectId: project.id, fencingToken: 1, status: "RUNNING" } })).id;
    await ensureHold({ userId, jobId, targetRemainingCredits: HOLD_CREDITS });
  });

  afterAll(async () => {
    await prisma.billingEntry.deleteMany({ where: { userId } });
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  });

  async function runPlannerCall(provider: Provider): Promise<void> {
    const { emit } = createEmitAdapter({ sessionId, userId, persist: async () => undefined, fence: { jobId, fencingToken: 1 } });
    const metered = meterJobProvider(provider, { emit, sessionId, purpose: "planner" });
    for await (const _chunk of metered.stream([], [], { signal: new AbortController().signal })) continue;
  }

  it("uses up the job's hold, writes a planner row for the job and adds to the session cost", async () => {
    await runPlannerCall(new FakeProvider([{ kind: "text", text: "{}", usage: USAGE }], MODEL));
    expect(await holdRemainingCredits(jobId)).toBe(HOLD_CREDITS - PLANNER_CREDITS);
    const rows = await prisma.billingEntry.findMany({ where: { userId, kind: "usage" } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ jobId, sessionId, purpose: "planner", credits: BigInt(PLANNER_CREDITS) });
    const session = await prisma.session.findUniqueOrThrow({ where: { id: sessionId } });
    expect(session.tokenIn).toBe(USAGE.inputTokens);
  });

  it("an aborted call that never reported usage changes nothing", async () => {
    const before = await holdRemainingCredits(jobId);
    const aborted: Provider = { model: MODEL, async *stream() { throw new Error("aborted"); } };
    await expect(runPlannerCall(aborted)).rejects.toThrow("aborted");
    expect(await holdRemainingCredits(jobId)).toBe(before);
  });
});
