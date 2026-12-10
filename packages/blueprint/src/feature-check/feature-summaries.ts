import type { FeatureProgress, TaskStatus } from "@repo/contracts";
import { summarizeFeatureProgress } from "@repo/planner";
import { taskTypeFromPrisma } from "../map-task-row";

export interface SummaryTask {
  readonly type: string;
  readonly title: string;
  readonly owns: readonly string[];
  readonly featureId?: string | undefined;
  readonly status?: TaskStatus;
}

export function featureSummaries(tasks: readonly SummaryTask[]): FeatureProgress[] {
  return summarizeFeatureProgress(
    tasks.map((task) => ({
      type: taskTypeFromPrisma(task.type),
      status: task.status ?? "pending",
      title: task.title,
      owns: task.owns,
      featureId: task.featureId,
    })),
  );
}
