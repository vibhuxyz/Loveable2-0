import type { TaskType } from "@repo/contracts";

export const FOUNDATION_ID = "foundation";
export const AUTH_ID = "auth";
export const ACCOUNT_ID = "account";
export const PAGES_ID = "pages";
export const FINISH_ID = "finish";
export const ENTITY_ID_PREFIX = "entity-";
export const FEATURE_RESOURCE_PREFIX = "feature:";
export const FEATURE_CHECK_KEY_PREFIX = "check-";
export const MAX_FEATURE_ID_CHARS = 40;
export const AUTH_FEATURE = "auth";
export const USER_ENTITY_NAME = "User";
export const HOME_ROUTE = "/";

export const AUTH_PAGE_ROUTE = /^\/(login|log-in|sign-?in|sign-?up|register|auth)(\/|$)/;
export const ACCOUNT_PAGE_ROUTE = /^\/(settings|account|profile)(\/|$)/;

export const FINISH_TASK_TYPES: ReadonlySet<TaskType> = new Set([
  "responsive",
  "app-shell",
  "visual-verification",
  "security",
  "media",
  "admin",
  "seo",
  "testing",
  "deploy",
]);
