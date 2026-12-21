import { ENDPOINTS, providerFor } from "@repo/agent-core";
import { canUseModel, isModelMode, type PlanId } from "@repo/contracts";
import { prisma } from "@repo/db";
import { resolveNewSessionModel } from "./resolve";

function isModelConfigured(model: string): boolean {
  if (isModelMode(model)) return true;
  const key = process.env[ENDPOINTS[providerFor(model)].envKey];
  return typeof key === "string" && key.length > 0;
}

function isUsableOnPlan(plan: PlanId): (model: string) => boolean {
  return (model) => isModelConfigured(model) && canUseModel(plan, model);
}

export async function modelForNewSession(userId: string): Promise<string> {
  const [latest, user] = await Promise.all([
    prisma.session.findFirst({
      where: { project: { userId } },
      orderBy: { updatedAt: "desc" },
      select: { model: true },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { plan: true } }),
  ]);
  const plan = user?.plan ?? "FREE";
  return resolveNewSessionModel({ lastUsedModel: latest?.model ?? null, plan, isUsable: isUsableOnPlan(plan) });
}
