import { contractFiles } from "@repo/admin-crud";
import type { Runtime } from "@repo/agent-core";
import type { GeneratedAttempt } from "orchestrator";
import type { TaskDetail } from "../load-task-detail";
import { authSourceFor } from "./auth-source";

export async function generateContractAttempt(task: TaskDetail, runtime: Runtime): Promise<GeneratedAttempt> {
  const files = contractFiles(task.entities, { auth: authSourceFor(task.features, task.isModuleBuild) });
  await Promise.all(files.map((file) => runtime.writeFile(file.path, file.content)));
  return { kind: "completed", costCredits: 0, writtenPaths: files.map((file) => file.path) };
}
