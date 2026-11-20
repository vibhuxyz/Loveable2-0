import { prisma } from "../lib/prisma";
import { USAGE_KIND } from "./constants";
import type { LedgerBalance } from "./types";

export async function ledgerBalance(userId: string): Promise<LedgerBalance> {
  const [used, granted] = await Promise.all([
    prisma.billingEntry.aggregate({ where: { userId, kind: USAGE_KIND }, _sum: { credits: true } }),
    prisma.billingEntry.aggregate({ where: { userId, kind: { not: USAGE_KIND } }, _sum: { credits: true } }),
  ]);
  const usedCredits = Number(used._sum.credits ?? 0n);
  const grantedCredits = Number(granted._sum.credits ?? 0n);
  return { grantedCredits, usedCredits, balanceCredits: grantedCredits - usedCredits };
}
