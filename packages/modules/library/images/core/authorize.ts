import { HttpError, type AuthUser } from "@/modules/auth/core";
import { decideAccess } from "@/modules/rbac/core";
import { imagesConfig } from "./settings";

export function authorizeImages(user: AuthUser | null, verb: "upload" | "delete"): AuthUser {
  const isAllowed = decideAccess({ user, action: `images.${verb}`, entries: imagesConfig.access[verb] });
  if (isAllowed && user) return user;
  if (!user) throw new HttpError(401, "UNAUTHENTICATED", "Sign in to continue");
  throw new HttpError(403, "FORBIDDEN", "You do not have permission to do this", { action: `images.${verb}` });
}
