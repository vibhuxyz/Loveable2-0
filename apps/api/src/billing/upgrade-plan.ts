import { PLAN_IDS, defaultModeFor, usdToCredits, type PaidPlanId, type PlanId } from "@repo/contracts";
import { applyGrant, isUniqueViolation, prisma } from "@repo/db";

export interface UpgradePlanInput {
  userId: string;
  plan: PaidPlanId;
  creditsUsd: number;
  idempotencyKey: string;
}

export type UpgradePlanResult =
  | { ok: true; plan: PlanId; credits: number }
  | { ok: false; code: "USER_NOT_FOUND" | "PLAN_DOWNGRADE" };

function isDowngrade(current: PlanId, next: PlanId): boolean {
  return PLAN_IDS.indexOf(next) < PLAN_IDS.indexOf(current);
}

export async function upgradePlan(input: UpgradePlanInput): Promise<UpgradePlanResult> {
  const current = await prisma.user.findUnique({ where: { id: input.userId }, select: { plan: true } });
  if (!current) return { ok: false, code: "USER_NOT_FOUND" };
  if (isDowngrade(current.plan, input.plan)) return { ok: false, code: "PLAN_DOWNGRADE" };
  try {
    return await prisma.$transaction(async (tx) => {
      const credits = await applyGrant(tx, {
        userId: input.userId,
        kind: "plan_grant",
        credits: usdToCredits(input.creditsUsd),
        idempotencyKey: input.idempotencyKey,
      });
      const updated = await tx.user.update({ where: { id: input.userId }, data: { plan: input.plan }, select: { plan: true } });
      if (current.plan !== updated.plan) {
        await tx.session.updateMany({
          where: { project: { userId: input.userId }, model: defaultModeFor(current.plan) },
          data: { model: defaultModeFor(updated.plan) },
        });
      }
      return { ok: true, plan: updated.plan, credits } as const;
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    return currentState(input.userId);
  }
}

async function currentState(userId: string): Promise<UpgradePlanResult> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true, credits: true } });
  return user ? { ok: true, plan: user.plan, credits: Number(user.credits) } : { ok: false, code: "USER_NOT_FOUND" };
}
