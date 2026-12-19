import { prisma } from "@repo/db";
import type { BillingPeriod } from "./billing-period";

export async function pageViewsInPeriod(
  projectIds: readonly string[],
  period: BillingPeriod,
): Promise<Map<string, number>> {
  if (projectIds.length === 0) return new Map();
  const rows = await prisma.projectUsageDaily.groupBy({
    by: ["projectId"],
    where: { projectId: { in: [...projectIds] }, day: { gte: period.start, lt: period.end } },
    _sum: { pageViews: true },
  });
  return new Map(rows.map((row) => [row.projectId, Number(row._sum.pageViews ?? 0n)]));
}
