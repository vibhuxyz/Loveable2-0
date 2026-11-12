export { assertCan, can, decideAccess, listScope, type AccessDecision, type ResourceRef } from "./access";
export { evaluateAccess, listScopeFor, type ListScope } from "./evaluate-access";
export { requireRole } from "./require-role";
export { rbacConfig } from "./settings";
export type { AccessCheck, RbacHooks } from "./hooks";
export type { RbacConfig } from "./schema";
