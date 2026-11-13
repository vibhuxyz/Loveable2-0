import type { OpsErrorGroup } from "@repo/contracts";
import { FAILED_JOB_STATUS, MAX_ERROR_GROUPS } from "../constants";
import { capText } from "./text";
import type { LoadedJob } from "../types";

export function buildErrorGroups(jobs: readonly LoadedJob[]): {
  total: number;
  groups: OpsErrorGroup[];
} {
  const failed = jobs.filter((job) => job.status === FAILED_JOB_STATUS);
  const counts = new Map<string, number>();
  for (const job of failed) {
    const key = capText(job.error ?? "failed", 80) || "failed";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const groups = [...counts.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, MAX_ERROR_GROUPS);
  return { total: failed.length, groups };
}
