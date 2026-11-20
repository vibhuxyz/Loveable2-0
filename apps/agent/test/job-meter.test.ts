import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { FakeProvider, costUsd, reviewScreenshots, type Provider } from "@repo/agent-core";
import { usdToCredits } from "@repo/contracts";
import { ensureHold, grantCredits, holdRemainingCredits, prisma } from "@repo/db";
import { createEmitAdapter } from "../src/worker/emit-adapter";
import type { AgentEventSink } from "@repo/agent-core";
import { createJobMeter, meterJobProvider } from "../src/worker/job-wallet";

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
  let emit: AgentEventSink;

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { email: `${STAMP}@example.com`, hashPassword: "x" } });
    userId = user.id;
    await grantCredits({ userId, kind: "opening_balance", credits: STARTING_CREDITS, idempotencyKey: `open-${STAMP}` });
    const project = await prisma.project.create({ data: { name: STAMP, workspacePath: STAMP, userId } });
    sessionId = (await prisma.session.create({ data: { projectId: project.id } })).id;
    jobId = (await prisma.job.create({ data: { sessionId, projectId: project.id, fencingToken: 1, status: "RUNNING" } })).id;
    await ensureHold({ userId, jobId, targetRemainingCredits: HOLD_CREDITS });
    emit = createEmitAdapter({ sessionId, userId, persist: async () => undefined, fence: { jobId, fencingToken: 1 } }).emit;
  });

  afterAll(async () => {
    await prisma.billingEntry.deleteMany({ where: { userId } });
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  });

  async function runPlannerCall(provider: Provider): Promise<void> {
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

  it("one visual review is one visual_review row that uses up the job's hold", async () => {
    const before = await holdRemainingCredits(jobId);
    const review = JSON.stringify({
      scores: { hierarchy: 4, layout: 3, typography: 4, imagery: 2, spacing: 3, composition: 3, color: 3, rhythm: 4, distinctiveness: 2, mobile: 3 },
      issues: [],
    });
    const result = await reviewScreenshots({
      shots: [{ route: "/", viewport: "desktop", png: new Uint8Array([137, 80, 78, 71]) }],
      provider: new FakeProvider([{ kind: "text", text: review, usage: USAGE }], MODEL),
      meter: createJobMeter({ emit, sessionId, purpose: "visual_review" }),
    });
    expect(result.ok).toBe(true);
    expect(await holdRemainingCredits(jobId)).toBe(before - PLANNER_CREDITS);
    const rows = await prisma.billingEntry.findMany({ where: { userId, purpose: "visual_review" } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ jobId, credits: BigInt(PLANNER_CREDITS) });
  });
});
