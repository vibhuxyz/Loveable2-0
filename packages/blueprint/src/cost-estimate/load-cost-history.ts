import { prisma } from "@repo/db";
import { CENTS_PER_USD, HISTORY_ATTEMPT_LIMIT } from "./constants";
import { summarizeCosts, type TypeCostStats } from "./estimate";

export async function loadCostHistory(): Promise<Map<string, TypeCostStats>> {
  const rows = await prisma.taskAttempt.findMany({
    where: { status: "SUCCEEDED" },
    orderBy: { createdAt: "desc" },
    take: HISTORY_ATTEMPT_LIMIT,
    select: { costUsd: true, task: { select: { type: true } } },
  });
  return summarizeCosts(rows.map((row) => ({ type: row.task.type, costUsd: row.costUsd })), CENTS_PER_USD);
}
