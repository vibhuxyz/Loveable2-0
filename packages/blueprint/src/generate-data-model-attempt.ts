import { generateModelFile } from "@repo/admin-crud";
import type { Runtime } from "@repo/agent-core";
import { isOwnedEntity } from "@repo/contracts";
import type { GeneratedAttempt } from "orchestrator";
import type { TaskDetail } from "./load-task-detail";

export async function generateDataModelAttempt(
  task: TaskDetail,
  runtime: Runtime,
): Promise<GeneratedAttempt> {
  if (task.entities.length === 0) {
    return { kind: "failed", costCredits: 0, error: "No entities to model" };
  }

  const files = task.entities.map((entity) =>
    generateModelFile(entity, { hasOwner: isOwnedEntity(entity, task.entities) }),
  );
  await Promise.all(files.map((file) => runtime.writeFile(file.path, file.content)));
  return { kind: "completed", costCredits: 0, writtenPaths: files.map((file) => file.path) };
}
