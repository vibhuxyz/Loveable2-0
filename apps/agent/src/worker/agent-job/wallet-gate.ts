import { resolveStopNotice } from "@repo/agent-core";
import { isBalanceTooLow, type PlanId } from "@repo/contracts";
import { prisma, releaseSettledHolds } from "@repo/db";
import { reserveForJob } from "../job-wallet";
import { publishStatus } from "../persist";
import type { JobContext } from "./types";

export type WalletGate =
  | { readonly kind: "blocked"; readonly stopReason: string }
  | { readonly kind: "open"; readonly plan: PlanId; readonly reservedCredits: number };

export async function passWalletGate(context: JobContext): Promise<WalletGate> {
  const { userId, job, session, persist } = context;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { credits: true, plan: true } });
  await releaseSettledHolds(userId);
  const reservedCredits = user ? await reserveForJob({ userId, jobId: job.id }) : 0;
  if (user && !isBalanceTooLow(reservedCredits)) return { kind: "open", plan: user.plan, reservedCredits };
  const hasBalanceHeldElsewhere = user !== null && !isBalanceTooLow(Number(user.credits));
  const notice = resolveStopNotice(hasBalanceHeldElsewhere ? "balanceReserved" : "outOfCredits");
  publishStatus(session.id, "IDLE", notice.detail, notice.stopReason);
  await persist({
    role: "assistant",
    type: "text",
    content: notice.content,
    data: { stopReason: notice.stopReason },
  });
  return { kind: "blocked", stopReason: notice.stopReason };
}
