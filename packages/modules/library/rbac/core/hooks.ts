import type { AuthUser } from "@/modules/auth/core";

export interface AccessCheck {
  readonly user: AuthUser | null;
  readonly action: string;
  readonly ownerId: string | undefined;
}

export interface RbacHooks {
  canAccess(check: AccessCheck): boolean | undefined;
}
