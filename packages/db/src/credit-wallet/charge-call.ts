import type { ChargePurpose } from "@repo/contracts";
import { prisma } from "../lib/prisma";
import { USAGE_KIND } from "./constants";
import { isUniqueViolation } from "./grant";
import { toSessionTotals, type SessionTotals } from "./session-totals";

export interface CallCharge {
  readonly userId: string;
  readonly sessionId?: string;
  readonly purpose: ChargePurpose;
  readonly idempotencyKey: string;
  readonly credits: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

export type CallChargeResult =
  | { readonly kind: "charged"; readonly creditsRemaining: number; readonly session?: SessionTotals }
  | { readonly kind: "skipped" }
  | { readonly kind: "duplicate" };

function isChargeable(credits: number): boolean {
  return Number.isSafeInteger(credits) && credits > 0;
}

export async function chargeCall(charge: CallCharge): Promise<CallChargeResult> {
  if (!isChargeable(charge.credits)) return { kind: "skipped" };
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.billingEntry.create({
        data: {
          kind: USAGE_KIND, userId: charge.userId, sessionId: charge.sessionId ?? null, purpose: charge.purpose,
          idempotencyKey: charge.idempotencyKey, credits: charge.credits,
        },
      });
      const session = charge.sessionId
        ? await tx.session.update({
            where: { id: charge.sessionId },
            data: { costCredits: { increment: charge.credits }, tokenIn: { increment: charge.inputTokens }, tokenOut: { increment: charge.outputTokens } },
            select: { costCredits: true, tokenIn: true, tokenOut: true },
          })
        : undefined;
      const user = await tx.user.update({ where: { id: charge.userId }, data: { credits: { decrement: charge.credits } }, select: { credits: true } });
      return { kind: "charged", creditsRemaining: Number(user.credits), ...(session ? { session: toSessionTotals(session) } : {}) } as const;
    });
  } catch (error) {
    if (isUniqueViolation(error)) return { kind: "duplicate" };
    throw error;
  }
}
