import type { AuthSource } from "@repo/admin-crud";
import { AUTH_FEATURE } from "./constants";

export function authSourceFor(features: readonly string[], isModuleBuild: boolean): AuthSource {
  if (!features.includes(AUTH_FEATURE)) return "none";
  return isModuleBuild ? "module" : "agent";
}
