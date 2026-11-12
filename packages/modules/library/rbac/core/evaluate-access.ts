import type { AuthUser } from "@/modules/auth/core";

export interface AccessSubject {
  readonly user: AuthUser | null;
  readonly ownerId?: string | undefined;
}

export function isEntryGranted(entry: string, subject: AccessSubject): boolean {
  const { user, ownerId } = subject;
  if (entry === "public") return true;
  if (!user) return false;
  if (entry === "authenticated") return true;
  if (entry === "owner") return ownerId !== undefined && ownerId === user.id;
  return user.role === entry;
}

export function evaluateAccess(entries: readonly string[] | undefined, subject: AccessSubject): boolean {
  return entries !== undefined && entries.some((entry) => isEntryGranted(entry, subject));
}

export type ListScope = "all" | "own" | "none";

export function listScopeFor(entries: readonly string[] | undefined, user: AuthUser | null): ListScope {
  if (entries === undefined) return "none";
  if (entries.some((entry) => entry !== "owner" && isEntryGranted(entry, { user }))) return "all";
  return user && entries.includes("owner") ? "own" : "none";
}
