import type { Entity } from "../blueprint.schema";
import { USER_ENTITY_NAME } from "./constants";

export function isOwnedEntity(entity: Pick<Entity, "name" | "relations">, entities: readonly Pick<Entity, "name">[]): boolean {
  if (entity.name === USER_ENTITY_NAME) return false;
  const hasUserEntity = entities.some((candidate) => candidate.name === USER_ENTITY_NAME);
  return hasUserEntity && entity.relations.includes(USER_ENTITY_NAME);
}
