import { featureSummaries } from "@repo/blueprint";
import type { StatusTask } from "./types";

function numbered(tasks: readonly StatusTask[], start: number): string[] {
  return tasks.map((task, index) => `${start + index}. ${task.title}`);
}

export function plannedTaskLines(tasks: readonly StatusTask[]): string {
  if (!tasks.some((task) => task.featureId)) return numbered(tasks, 1).join("\n");
  const features = featureSummaries(tasks);
  const groups = features.map((feature) => ({ label: feature.label, tasks: tasks.filter((task) => task.featureId === feature.id) }));
  const ungrouped = tasks.filter((task) => !task.featureId);
  const lines = [...groups, ...(ungrouped.length > 0 ? [{ label: "Other", tasks: ungrouped }] : [])].reduce<{ lines: string[]; next: number }>(
    (state, group) => ({ lines: [...state.lines, `${group.label}:`, ...numbered(group.tasks, state.next)], next: state.next + group.tasks.length }),
    { lines: [], next: 1 },
  );
  return lines.lines.join("\n");
}
