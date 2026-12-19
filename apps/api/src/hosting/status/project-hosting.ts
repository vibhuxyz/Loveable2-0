import { hostingLimitsFor, isNearPageViewLimit, type ProjectHosting } from "@repo/contracts";
import { prisma } from "@repo/db";
import { billingPeriodAt, pageViewsInPeriod } from "../usage";

export async function projectHosting(projectId: string, userId: string, now: Date): Promise<ProjectHosting | null> {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId },
    select: { id: true, hostingMode: true, hostingState: true, vercelProjectId: true, user: { select: { plan: true } } },
  });
  if (!project) return null;

  const period = billingPeriodAt(now);
  const [usage, sitesUsed] = await Promise.all([
    pageViewsInPeriod([project.id], period),
    prisma.project.count({ where: { userId, hostingMode: "PLATFORM", vercelProjectId: { not: null } } }),
  ]);
  const pageViews = usage.get(project.id) ?? 0;
  const plan = project.user.plan;
  return {
    mode: project.hostingMode,
    state: project.hostingState,
    plan,
    isDeployed: project.vercelProjectId !== null,
    period: { start: period.start.toISOString(), end: period.end.toISOString() },
    pageViews,
    limits: hostingLimitsFor(plan),
    sitesUsed,
    isNearLimit: project.hostingMode === "PLATFORM" && isNearPageViewLimit(pageViews, plan),
  };
}
