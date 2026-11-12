import { HttpError, type AuthUser } from "@/modules/auth/core";
import { decideAccess } from "@/modules/rbac/core";
import type { ResourceConfig, Verb } from "./schema";

export interface RecordAccess {
  readonly user: AuthUser | null;
  readonly key: string;
  readonly resource: ResourceConfig;
  readonly verb: Verb;
  readonly ownerId?: string | undefined;
}

export function authorizeRecord({ user, key, resource, verb, ownerId }: RecordAccess): AuthUser | null {
  const entries = resource.access[verb];
  const isAllowed = decideAccess({ user, action: `${key}.${verb}`, entries, ownerId });
  if (isAllowed) return user;
  if (!user) throw new HttpError(401, "UNAUTHENTICATED", "Sign in to continue");
  if (entries.includes("owner") && ownerId !== undefined) throw new HttpError(404, "RECORD_NOT_FOUND", "This record does not exist");
  throw new HttpError(403, "FORBIDDEN", "You do not have permission to do this", { action: `${key}.${verb}` });
}

export type ListScope = { kind: "all" } | { kind: "own"; ownerId: string };

export function authorizeList({ user, key, resource }: Omit<RecordAccess, "verb" | "ownerId">): ListScope {
  const entries = resource.access.list;
  const action = `${key}.list`;
  const nonOwner = entries.filter((entry) => entry !== "owner");
  if (decideAccess({ user, action, entries: nonOwner })) return { kind: "all" };
  if (user && entries.includes("owner") && resource.ownerField) return { kind: "own", ownerId: user.id };
  if (!user) throw new HttpError(401, "UNAUTHENTICATED", "Sign in to continue");
  throw new HttpError(403, "FORBIDDEN", "You do not have permission to do this", { action });
}
