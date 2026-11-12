import { HttpError, requireUser, type AuthUser } from "@/modules/auth/core";

export async function requireRole(request: Request, ...roles: readonly string[]): Promise<AuthUser> {
  const user = await requireUser(request);
  if (!roles.includes(user.role)) throw new HttpError(403, "FORBIDDEN", "You do not have permission to do this", { roles });
  return user;
}
