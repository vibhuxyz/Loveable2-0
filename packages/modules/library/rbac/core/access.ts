import { HttpError, type AuthUser } from "@/modules/auth/core";
import { hooks } from "../extend";
import { evaluateAccess, listScopeFor, type ListScope } from "./evaluate-access";
import { rbacConfig } from "./settings";

export interface ResourceRef {
  readonly ownerId?: string | undefined;
}

export interface AccessDecision {
  readonly user: AuthUser | null;
  readonly action: string;
  readonly entries: readonly string[] | undefined;
  readonly ownerId?: string | undefined;
}

export function decideAccess({ user, action, entries, ownerId }: AccessDecision): boolean {
  const override = hooks.canAccess?.({ user, action, ownerId });
  if (override !== undefined) return override;
  return evaluateAccess(entries, { user, ownerId });
}

export function can(user: AuthUser | null, action: string, resource: ResourceRef = {}): boolean {
  return decideAccess({ user, action, entries: rbacConfig.permissions[action], ownerId: resource.ownerId });
}

export function assertCan(user: AuthUser | null, action: string, resource: ResourceRef = {}): asserts user is AuthUser {
  if (!user) throw new HttpError(401, "UNAUTHENTICATED", "Sign in to continue");
  if (!can(user, action, resource)) throw new HttpError(403, "FORBIDDEN", "You do not have permission to do this", { action });
}

export function listScope(user: AuthUser | null, action: string): ListScope {
  return listScopeFor(rbacConfig.permissions[action], user);
}
