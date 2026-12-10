import {
  collectionRouteSource,
  itemReadRouteSource,
  ownedCollectionRouteSource,
  ownedItemRouteSource,
  ownerModuleFile,
  toSlug,
  type GeneratedFile,
  type RouteSchemaOptions,
} from "@repo/admin-crud";
import type { Runtime } from "@repo/agent-core";
import { isOwnedEntity, type Entity } from "@repo/contracts";
import type { GeneratedAttempt } from "orchestrator";
import { readsContracts } from "./contract-task";
import type { TaskDetail } from "./load-task-detail";

const AUTH_FEATURE = "auth";

function findEntityForTask(task: TaskDetail): Entity | undefined {
  const ownedPath = task.owns.find((path) => path.startsWith("src/app/api/"));
  const slug = ownedPath?.split("/")[3];
  return task.entities.find((entity) => toSlug(entity.name) === slug);
}

function schemaOptionsFor(task: TaskDetail): RouteSchemaOptions {
  return { schemaSource: readsContracts(task.reads) ? "contract" : "inline" };
}

function publicRouteFiles(entity: Entity, task: TaskDetail): GeneratedFile[] {
  const slug = toSlug(entity.name);
  return [
    { path: `src/app/api/${slug}/route.ts`, content: collectionRouteSource(entity, schemaOptionsFor(task)) },
    { path: `src/app/api/${slug}/[id]/route.ts`, content: itemReadRouteSource(entity) },
  ];
}

function hasAgentWrittenAuth(task: TaskDetail): boolean {
  return task.features.includes(AUTH_FEATURE) && !task.isModuleBuild;
}

function ownedRouteFiles(entity: Entity, task: TaskDetail): GeneratedFile[] {
  const slug = toSlug(entity.name);
  const ownedEntities = task.entities.filter((candidate) => isOwnedEntity(candidate, task.entities));
  return [
    { path: `src/app/api/${slug}/route.ts`, content: ownedCollectionRouteSource(entity, schemaOptionsFor(task)) },
    { path: `src/app/api/${slug}/[id]/route.ts`, content: ownedItemRouteSource(entity, schemaOptionsFor(task)) },
    ownerModuleFile({ ownedEntities, hasAuth: hasAgentWrittenAuth(task) }),
  ];
}

export async function generatePublicApiAttempt(
  task: TaskDetail,
  runtime: Runtime,
): Promise<GeneratedAttempt> {
  const entity = findEntityForTask(task);
  if (!entity) {
    return { kind: "failed", costCredits: 0, error: "No matching entity found for this api task" };
  }

  const files = isOwnedEntity(entity, task.entities) ? ownedRouteFiles(entity, task) : publicRouteFiles(entity, task);
  await Promise.all(files.map((file) => runtime.writeFile(file.path, file.content)));
  return { kind: "completed", costCredits: 0, writtenPaths: files.map((file) => file.path) };
}
