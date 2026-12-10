import { featureSummaries, isFeatureCheckType } from "@repo/blueprint";
import type { FeatureReady } from "@repo/contracts";
import type { PersistFields } from "../persist";
import type { StatusTask } from "./types";

export function featureReadyFields(task: StatusTask, tasks: readonly StatusTask[]): PersistFields | undefined {
  if (!isFeatureCheckType(task.type) || !task.featureId) return undefined;
  const summary = featureSummaries(tasks.filter((candidate) => candidate.featureId === task.featureId))[0];
  if (!summary) return undefined;
  const featureReady: FeatureReady = { featureId: summary.id, label: summary.label, ...(summary.route ? { route: summary.route } : {}) };
  const where = summary.route ? ` It is open at ${summary.route} in the preview.` : "";
  return { role: "assistant", type: "text", content: `✅ Feature ready: ${summary.label}.${where}`, data: { featureReady } };
}
