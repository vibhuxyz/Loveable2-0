import { codingProfileFor, delegatedStatus } from "@repo/blueprint";
import { publishStatus, type PersistFields } from "../persist";
import { featureReadyFields } from "./feature-ready";
import type { StatusTask } from "./types";

export interface TaskStatusReporterOptions {
  readonly sessionId: string;
  readonly tasks: readonly StatusTask[];
  readonly persist: (fields: PersistFields) => Promise<unknown>;
}

function delegatedEntries(labelByTitle: ReadonlyMap<string, string>): { title: string; label: string }[] {
  return [...labelByTitle.entries()].map(([title, label]) => ({ title, label }));
}

function finishedFields(task: StatusTask | undefined, title: string, status: string, tasks: readonly StatusTask[]): PersistFields {
  const ready = status === "done" && task ? featureReadyFields(task, tasks) : undefined;
  return ready ?? { role: "assistant", type: "text", content: status === "done" ? `✅ ${title}` : `❌ ${title}` };
}

export function createTaskStatusReporter(options: TaskStatusReporterOptions): (taskId: string, status: string) => void {
  const { sessionId, tasks, persist } = options;
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const reported = new Set<string>();
  const delegated = new Set<string>();
  const labelByTitle = new Map<string, string>();
  return (taskId, status) => {
    const task = taskById.get(taskId);
    const title = task?.title ?? taskId;
    const isFinished = status === "done" || status === "failed";
    if (status === "running") labelByTitle.set(title, codingProfileFor(task?.type ?? "").label);
    if (status === "running" && !delegated.has(taskId)) {
      delegated.add(taskId);
      void persist({ role: "assistant", type: "text", content: `Delegated to ${labelByTitle.get(title) ?? ""}: ${title}`, data: { delegation: labelByTitle.get(title), transcriptOnly: true } });
    }
    if (isFinished) labelByTitle.delete(title);
    if (status === "running" || isFinished) publishStatus(sessionId, "RUNNING", delegatedStatus(delegatedEntries(labelByTitle)));
    if (!isFinished || reported.has(taskId)) return;
    reported.add(taskId);
    void persist(finishedFields(task, title, status, tasks));
  };
}
