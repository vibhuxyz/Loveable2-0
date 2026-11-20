import { afterAll, describe, expect, it } from "bun:test";
import { CHARGE_PURPOSES } from "@repo/contracts";
import { chargeCall, grantCredits, ledgerBalance, prisma } from "../src";

const createdUserIds: string[] = [];
const STARTING_CREDITS = 1_000_000;
const CALL_CREDITS = 12_345;

async function seedUser(): Promise<{ userId: string; sessionId: string }> {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const user = await prisma.user.create({ data: { email: `call-${stamp}@example.com`, hashPassword: "x" } });
  createdUserIds.push(user.id);
  await grantCredits({ userId: user.id, kind: "opening_balance", credits: STARTING_CREDITS, idempotencyKey: `open-${stamp}` });
  const project = await prisma.project.create({ data: { name: "p", workspacePath: "/tmp/p", userId: user.id } });
  const session = await prisma.session.create({ data: { projectId: project.id } });
  return { userId: user.id, sessionId: session.id };
}

function charge(userId: string, overrides: Partial<Parameters<typeof chargeCall>[0]> = {}) {
  return chargeCall({
    userId, purpose: "theme", idempotencyKey: `call:${crypto.randomUUID()}:0`,
    costUsd: CALL_CREDITS / 1_000_000, credits: CALL_CREDITS, inputTokens: 10, outputTokens: 20, ...overrides,
  });
}

async function balanceOf(userId: string): Promise<number> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { credits: true } });
  return Number(user.credits);
}

afterAll(async () => {
  await prisma.billingEntry.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
});

describe("chargeCall", () => {
  it("one usage report writes one ledger row and lowers the balance once", async () => {
    const { userId } = await seedUser();
    const result = await charge(userId, { purpose: "prompt_enhance" });
    expect(result.kind).toBe("charged");
    const rows = await prisma.billingEntry.findMany({ where: { userId, kind: "usage" } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ jobId: null, sessionId: null, purpose: "prompt_enhance", credits: BigInt(CALL_CREDITS) });
    expect(await balanceOf(userId)).toBe(STARTING_CREDITS - CALL_CREDITS);
  });

  it("the same idempotency key twice writes one row", async () => {
    const { userId } = await seedUser();
    const idempotencyKey = `call:${crypto.randomUUID()}:0`;
    const first = await charge(userId, { idempotencyKey });
    const second = await charge(userId, { idempotencyKey });
    expect([first.kind, second.kind]).toEqual(["charged", "duplicate"]);
    expect(await prisma.billingEntry.count({ where: { userId, kind: "usage" } })).toBe(1);
    expect(await balanceOf(userId)).toBe(STARTING_CREDITS - CALL_CREDITS);
  });

  it("zero usage writes no row and leaves the balance alone", async () => {
    const { userId } = await seedUser();
    const result = await charge(userId, { credits: 0, costUsd: 0 });
    expect(result.kind).toBe("skipped");
    expect(await prisma.billingEntry.count({ where: { userId, kind: "usage" } })).toBe(0);
    expect(await balanceOf(userId)).toBe(STARTING_CREDITS);
  });

  it("a call tied to a session adds to the session cost and tokens", async () => {
    const { userId, sessionId } = await seedUser();
    const result = await charge(userId, { sessionId, purpose: "plan_preview" });
    const session = await prisma.session.findUniqueOrThrow({ where: { id: sessionId } });
    expect(session.cost).toBeCloseTo(CALL_CREDITS / 1_000_000, 9);
    expect([session.tokenIn, session.tokenOut]).toEqual([10, 20]);
    expect(result.kind === "charged" && result.session?.tokenIn).toBe(10);
  });

  it("a session's costCredits equals the sum of its ledger usage rows", async () => {
    const { userId, sessionId } = await seedUser();
    await charge(userId, { sessionId, credits: 1_001 });
    await charge(userId, { sessionId, credits: 2_500 });
    const session = await prisma.session.findUniqueOrThrow({ where: { id: sessionId } });
    const ledger = await prisma.billingEntry.aggregate({ where: { sessionId, kind: "usage" }, _sum: { credits: true } });
    expect(session.costCredits).toBe(ledger._sum.credits ?? 0n);
    expect(session.costCredits).toBe(3_501n);
  });

  it("keeps the ledger equal to the balance", async () => {
    const { userId } = await seedUser();
    await charge(userId);
    await charge(userId);
    const ledger = await ledgerBalance(userId);
    expect(ledger.balanceCredits).toBe(await balanceOf(userId));
  });

  it("the database accepts every purpose the contract lists", async () => {
    const { userId } = await seedUser();
    for (const purpose of CHARGE_PURPOSES) {
      expect((await charge(userId, { purpose })).kind).toBe("charged");
    }
    expect(await prisma.billingEntry.count({ where: { userId, kind: "usage" } })).toBe(CHARGE_PURPOSES.length);
  });

  it("the database rejects a purpose outside the fixed list", async () => {
    const { userId } = await seedUser();
    const insertUnknownPurpose = async () => {
      await prisma.billingEntry.create({ data: { userId, kind: "usage", credits: 1, idempotencyKey: `bad-${crypto.randomUUID()}`, purpose: "mystery" } });
    };
    await expect(insertUnknownPurpose()).rejects.toThrow();
  });
});
