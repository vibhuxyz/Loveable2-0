import { OWNER_MODULE_FILE, isOwnedEntity, type Blueprint, type Entity } from "@repo/contracts";
import { AUTH_FEATURE, AUTH_GLOB, MODELS_GLOB, PACKAGE_MANIFEST, PROJECT_DATABASE, SEED_FILE } from "./constants";
import { toSlug } from "./slug";
import type { TaskDraft } from "./types";

function apiDraft(entity: Entity, blueprint: Blueprint): TaskDraft {
  const isOwned = isOwnedEntity(entity, blueprint.entities);
  const authReads = isOwned && blueprint.features.includes(AUTH_FEATURE) ? [AUTH_GLOB] : [];
  return {
    key: `api-${toSlug(entity.name)}`,
    type: "api",
    title: `API routes: ${entity.name}`,
    owns: [`src/app/api/${toSlug(entity.name)}/**`, ...(isOwned ? [OWNER_MODULE_FILE] : [])],
    reads: [MODELS_GLOB, ...authReads],
  };
}

export function dataDrafts(blueprint: Blueprint): TaskDraft[] {
  if (blueprint.entities.length === 0) return [];
  const entityNames = blueprint.entities
    .map((entity) => entity.name)
    .join(", ");
  return [
    {
      key: "schema",
      type: "schema",
      title: `Data model: ${entityNames}`,
      owns: [MODELS_GLOB, PROJECT_DATABASE],
      reads: [PACKAGE_MANIFEST],
    },
    ...blueprint.entities.map((entity) => apiDraft(entity, blueprint)),
    {
      key: "seed",
      type: "seed",
      title: "Seed data",
      owns: [SEED_FILE, PROJECT_DATABASE],
      reads: [MODELS_GLOB],
    },
  ];
}
