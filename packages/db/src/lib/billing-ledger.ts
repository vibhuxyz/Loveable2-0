import { Prisma } from "../../generated/prisma/client";
import { withJobFence, type JobFenceRef } from "./job-fence";

const UNIQUE_VIOLATION = "P2002";

export interface UsageCharge {
  readonly fence: JobFenceRef;
  readonly sequence: number;
  readonly userId: string;
  readonly sessionId: string;
  readonly costUsd: number;
  readonly credits: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

export type ChargeResult =
  | { readonly kind: "charged"; readonly session: { cost: number; tokenIn: number; tokenOut: number }; readonly creditsRemaining: number }
  | { readonly kind: "duplicate" };

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION;
}

// Ledger row, session totals and the user's balance change in ONE transaction
// that also validates the fencing token. Either all of it happens exactly once
// or none of it does: a stale worker is rejected, a repeated event is a no-op.
export async function chargeUsage(charge: UsageCharge): Promise<ChargeResult> {
  try {
    return await withJobFence(charge.fence, async (tx) => {
      await tx.billingEntry.create({
        data: {
          jobId: charge.fence.jobId, fencingToken: charge.fence.fencingToken, sequence: charge.sequence,
          userId: charge.userId, sessionId: charge.sessionId, costUsd: charge.costUsd, credits: charge.credits,
        },
      });
      const session = await tx.session.update({
        where: { id: charge.sessionId },
        data: { cost: { increment: charge.costUsd }, tokenIn: { increment: charge.inputTokens }, tokenOut: { increment: charge.outputTokens } },
        select: { cost: true, tokenIn: true, tokenOut: true },
      });
      const user = await tx.user.update({ where: { id: charge.userId }, data: { credits: { decrement: charge.credits } }, select: { credits: true } });
      return { kind: "charged", session, creditsRemaining: user.credits } as const;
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
  return { jobId, ledgerCredits: sum._sum.credits ?? 0, entryCount: sum._count };
}
