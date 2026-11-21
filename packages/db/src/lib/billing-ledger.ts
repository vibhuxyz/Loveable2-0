import type { ChargePurpose } from "@repo/contracts";
import { Prisma } from "../../generated/prisma/client";
import { HOLD_HELD, USAGE_KIND } from "../credit-wallet/constants";
import { toSessionTotals, type SessionTotals } from "../credit-wallet/session-totals";
import { withJobFence, type JobFenceRef } from "./job-fence";

const UNIQUE_VIOLATION = "P2002";

export interface UsageCharge {
  readonly fence: JobFenceRef;
  readonly sequence: number;
  readonly userId: string;
  readonly sessionId: string;
  readonly purpose: ChargePurpose;
  readonly credits: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

export type ChargeResult =
  | { readonly kind: "charged"; readonly session: SessionTotals; readonly creditsRemaining: number }
  | { readonly kind: "duplicate" };

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION;
}

// Ledger row, session totals and the user's balance change in ONE transaction
// that also validates the fencing token. Either all of it happens exactly once
// or none of it does: a stale worker is rejected, a repeated event is a no-op.
async function unchargedSnapshot(tx: Prisma.TransactionClient, charge: UsageCharge): Promise<ChargeResult> {
  const [session, user] = await Promise.all([
    tx.session.findUniqueOrThrow({ where: { id: charge.sessionId }, select: { costCredits: true, tokenIn: true, tokenOut: true } }),
    tx.user.findUniqueOrThrow({ where: { id: charge.userId }, select: { credits: true } }),
  ]);
  return { kind: "charged", session: toSessionTotals(session), creditsRemaining: Number(user.credits) };
}

export async function chargeUsage(charge: UsageCharge): Promise<ChargeResult> {
  try {
    return await withJobFence(charge.fence, async (tx) => {
      if (charge.credits <= 0) return unchargedSnapshot(tx, charge);
      await tx.billingEntry.create({
        data: {
          kind: USAGE_KIND, jobId: charge.fence.jobId, fencingToken: charge.fence.fencingToken, sequence: charge.sequence,
          userId: charge.userId, sessionId: charge.sessionId, purpose: charge.purpose, credits: charge.credits,
        },
      });
      const session = await tx.session.update({
        where: { id: charge.sessionId },
        data: { costCredits: { increment: charge.credits }, tokenIn: { increment: charge.inputTokens }, tokenOut: { increment: charge.outputTokens } },
        select: { costCredits: true, tokenIn: true, tokenOut: true },
      });
      await tx.creditHold.updateMany({
        where: { jobId: charge.fence.jobId, status: HOLD_HELD },
        data: { consumedCredits: { increment: charge.credits } },
      });
      const user = await tx.user.update({ where: { id: charge.userId }, data: { credits: { decrement: charge.credits } }, select: { credits: true } });
      return { kind: "charged", session: toSessionTotals(session), creditsRemaining: Number(user.credits) } as const;
    });
  } catch (error) {
    if (isUniqueViolation(error)) return { kind: "duplicate" };
    throw error;
  }
}

export interface LedgerReconciliation {
  readonly jobId: string;
  readonly ledgerCredits: number;
  readonly entryCount: number;
}

export async function ledgerTotalForJob(jobId: string, client: Pick<typeof import("./prisma").prisma, "billingEntry">): Promise<LedgerReconciliation> {
  const sum = await client.billingEntry.aggregate({ where: { jobId }, _sum: { credits: true }, _count: true });
  return { jobId, ledgerCredits: Number(sum._sum.credits ?? 0n), entryCount: sum._count };
}
