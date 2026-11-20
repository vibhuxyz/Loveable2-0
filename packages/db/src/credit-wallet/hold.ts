import type { Prisma } from "../../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { HOLD_HELD, HOLD_RELEASED } from "./constants";
import type { HoldState } from "./types";

const TERMINAL_JOB_STATUSES = ["SUCCEEDED", "FAILED", "CANCELLED"] as const;

interface EnsureHoldInput {
  readonly userId: string;
  readonly jobId: string;
  readonly targetRemainingCredits: number;
}

async function lockedBalance(tx: Prisma.TransactionClient, userId: string): Promise<bigint> {
  const rows = await tx.$queryRaw<{ credits: bigint }[]>`SELECT "credits" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
  return rows[0]?.credits ?? 0n;
}

async function heldByOtherJobs(tx: Prisma.TransactionClient, userId: string, jobId: string): Promise<bigint> {
  const rows = await tx.$queryRaw<{ held: bigint }[]>`
    SELECT COALESCE(SUM(GREATEST("amountCredits" - "consumedCredits", 0)), 0)::bigint AS held
    FROM "CreditHold"
    WHERE "userId" = ${userId} AND "status" = ${HOLD_HELD} AND "jobId" <> ${jobId}`;
  return rows[0]?.held ?? 0n;
}

function minBigint(left: bigint, right: bigint): bigint {
  return left < right ? left : right;
}

function maxBigint(left: bigint, right: bigint): bigint {
  return left > right ? left : right;
}

export async function ensureHold(input: EnsureHoldInput): Promise<HoldState> {
  const { userId, jobId, targetRemainingCredits } = input;
  return prisma.$transaction(async (tx) => {
    const balance = await lockedBalance(tx, userId);
    const otherHeld = await heldByOtherJobs(tx, userId, jobId);
    const ceiling = maxBigint(0n, balance - otherHeld);
    const existing = await tx.creditHold.findUnique({ where: { jobId } });
    const isOpen = existing?.status === HOLD_HELD;
    const consumed = isOpen ? existing.consumedCredits : 0n;
    const currentRemaining = isOpen ? maxBigint(0n, existing.amountCredits - existing.consumedCredits) : 0n;
    const remaining = minBigint(maxBigint(currentRemaining, BigInt(targetRemainingCredits)), ceiling);
    await tx.creditHold.upsert({
      where: { jobId },
      create: { userId, jobId, amountCredits: remaining, consumedCredits: 0n, status: HOLD_HELD },
      update: { amountCredits: consumed + remaining, consumedCredits: consumed, status: HOLD_HELD, releasedAt: null },
    });
    return { remainingCredits: Number(remaining), spendableCredits: Number(ceiling - remaining) };
  });
}

export async function holdRemainingCredits(jobId: string): Promise<number> {
  const hold = await prisma.creditHold.findUnique({ where: { jobId } });
  if (!hold || hold.status !== HOLD_HELD) return 0;
  return Number(maxBigint(0n, hold.amountCredits - hold.consumedCredits));
}

export async function releaseHold(jobId: string): Promise<void> {
  await prisma.creditHold.updateMany({
    where: { jobId, status: HOLD_HELD },
    data: { status: HOLD_RELEASED, releasedAt: new Date() },
  });
}

export async function releaseSettledHolds(userId: string, now: Date = new Date()): Promise<number> {
  const released = await prisma.creditHold.updateMany({
    where: {
      userId,
      status: HOLD_HELD,
      job: {
        OR: [
          { status: { in: [...TERMINAL_JOB_STATUSES] } },
          { status: "QUEUED" },
          { leaseExpiresAt: { lt: now } },
        ],
      },
    },
    data: { status: HOLD_RELEASED, releasedAt: new Date() },
  });
  return released.count;
}

export async function spendableCredits(userId: string): Promise<number> {
  await releaseSettledHolds(userId);
  return prisma.$transaction(async (tx) => {
    const balance = await lockedBalance(tx, userId);
    return Number(maxBigint(0n, balance - (await heldByOtherJobs(tx, userId, ""))));
  });
}
