import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { MAX_GRANT_CREDITS } from "./constants";
import type { GrantInput, GrantResult } from "./types";

const UNIQUE_VIOLATION = "P2002";

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION;
}

function rejection(credits: number): string | undefined {
  if (!Number.isSafeInteger(credits) || credits <= 0) return "credits must be a positive whole number";
  if (credits > MAX_GRANT_CREDITS) return `credits cannot exceed ${MAX_GRANT_CREDITS}`;
  return undefined;
}

async function currentCredits(userId: string): Promise<number> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { credits: true } });
  return Number(user?.credits ?? 0n);
}

export async function applyGrant(tx: Prisma.TransactionClient, input: GrantInput): Promise<number> {
  await tx.billingEntry.create({
    data: { kind: input.kind, userId: input.userId, credits: input.credits, idempotencyKey: input.idempotencyKey, note: input.note ?? null },
  });
  const user = await tx.user.update({
    where: { id: input.userId },
    data: { credits: { increment: input.credits } },
    select: { credits: true },
  });
  return Number(user.credits);
}

export async function grantCredits(input: GrantInput): Promise<GrantResult> {
  const reason = rejection(input.credits);
  if (reason) return { kind: "rejected", reason };
  try {
    const creditsAfter = await prisma.$transaction((tx) => applyGrant(tx, input));
    return { kind: "granted", creditsAfter };
  } catch (error) {
    if (isUniqueViolation(error)) return { kind: "duplicate", creditsAfter: await currentCredits(input.userId) };
    throw error;
  }
}
