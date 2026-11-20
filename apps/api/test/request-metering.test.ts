import "../src/env";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { createMeteredProvider, costUsd, FakeProvider } from "@repo/agent-core";
import { usdToCredits } from "@repo/contracts";
import { grantCredits, prisma } from "@repo/db";
import { RequestMetering } from "../src/metering";

const MODEL = "gpt-5.4-mini";
const STARTING_CREDITS = 2_000_000;
const USAGE = { inputTokens: 3_000, outputTokens: 1_000 };
const EXPECTED_CREDITS = usdToCredits(costUsd(MODEL, USAGE));

async function drain(metering: RequestMetering, purpose: "theme" | "plan_preview", usage?: typeof USAGE): Promise<void> {
  const inner = new FakeProvider([{ kind: "text", text: "ok", ...(usage ? { usage } : {}) }], MODEL);
  const provider = createMeteredProvider(inner, metering.meterFor(purpose));
  for await (const _chunk of provider.stream([], [], { signal: new AbortController().signal })) continue;
}

describe("request metering", () => {
  let userId: string;
  let sessionId: string;

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { email: `meter-${Date.now()}@example.com`, hashPassword: "x" } });
    userId = user.id;
    await grantCredits({ userId, kind: "opening_balance", credits: STARTING_CREDITS, idempotencyKey: `open-${userId}` });
    const project = await prisma.project.create({ data: { name: "meter", workspacePath: `meter-${Date.now()}`, userId } });
    sessionId = (await prisma.session.create({ data: { projectId: project.id } })).id;
  });

  afterAll(async () => {
    await prisma.billingEntry.deleteMany({ where: { userId } });
    await prisma.user.delete({ where: { id: userId } });
  });

  it("charges each call of one request under its own key and purpose", async () => {
    const metering = new RequestMetering({ userId, sessionId });
    await drain(metering, "plan_preview", USAGE);
    await drain(metering, "theme", USAGE);
    const rows = await prisma.billingEntry.findMany({ where: { userId, kind: "usage" }, orderBy: { createdAt: "asc" } });
    expect(rows.map((row) => [row.purpose, row.sessionId])).toEqual([
      ["plan_preview", sessionId],
      ["theme", sessionId],
    ]);
    const keys = rows.map((row) => row.idempotencyKey ?? "");
    expect(new Set(keys).size).toBe(2);
    expect(keys.every((key) => key.startsWith(`call:${userId}:`))).toBe(true);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { credits: true } });
    expect(Number(user.credits)).toBe(STARTING_CREDITS - 2 * EXPECTED_CREDITS);
  });

  it("a call that reported no usage writes no row", async () => {
    const before = await prisma.billingEntry.count({ where: { userId, kind: "usage" } });
    await drain(new RequestMetering({ userId }), "theme");
    expect(await prisma.billingEntry.count({ where: { userId, kind: "usage" } })).toBe(before);
  });

  it("two requests from one user are both charged, whatever id the client sends", async () => {
    const before = await prisma.billingEntry.count({ where: { userId, kind: "usage" } });
    await drain(new RequestMetering({ userId }), "theme", USAGE);
    await drain(new RequestMetering({ userId }), "theme", USAGE);
    expect(await prisma.billingEntry.count({ where: { userId, kind: "usage" } })).toBe(before + 2);
  });

  it("another user's calls are charged to that user and never collide with this user's keys", async () => {
    const other = await prisma.user.create({ data: { email: `meter-other-${Date.now()}@example.com`, hashPassword: "x" } });
    try {
      await drain(new RequestMetering({ userId: other.id }), "theme", USAGE);
      const otherRows = await prisma.billingEntry.findMany({ where: { userId: other.id, kind: "usage" } });
      expect(otherRows).toHaveLength(1);
      expect(otherRows[0]?.idempotencyKey?.startsWith(`call:${other.id}:`)).toBe(true);
    } finally {
      await prisma.billingEntry.deleteMany({ where: { userId: other.id } });
      await prisma.user.delete({ where: { id: other.id } });
    }
  });
});
