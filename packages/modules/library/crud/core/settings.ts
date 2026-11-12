import { HttpError } from "@/modules/auth/core";
import { rbacConfig } from "@/modules/rbac/core";
import config from "../config";
import { VERBS, type CrudConfig, type ResourceConfig } from "./schema";

export const crudConfig: CrudConfig = config;

const ACCESS_KEYWORDS: readonly string[] = ["owner", "public", "authenticated"];

export function findUnknownAccessEntries(settings: CrudConfig, roles: readonly string[]): string[] {
  const known = new Set<string>([...roles, ...ACCESS_KEYWORDS]);
  return Object.entries(settings.resources).flatMap(([key, resource]) =>
    VERBS.flatMap((verb) => resource.access[verb].filter((entry) => !known.has(entry)).map((entry) => `${key}.access.${verb}: "${entry}"`)),
  );
}

const unknownEntries = findUnknownAccessEntries(crudConfig, rbacConfig.roles);
if (unknownEntries.length > 0) {
  throw new Error(`src/modules/crud/config.ts uses roles that src/modules/rbac/config.ts does not define: ${unknownEntries.join("; ")}`);
}

export function resourceOrNotFound(key: string): ResourceConfig {
  const resource = Object.hasOwn(crudConfig.resources, key) ? crudConfig.resources[key] : undefined;
  if (!resource) throw new HttpError(404, "RESOURCE_NOT_FOUND", `There is no resource named "${key}"`);
  return resource;
}
