export const MODULE_IDS = ["sections", "auth", "rbac", "crud", "payments", "images"] as const;

export const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
export const HOOK_NAME_PATTERN = /^(?:on|can)[A-Z][A-Za-z0-9]*$/;
export const ENV_VAR_NAME_PATTERN = /^[A-Z][A-Z0-9_]*$/;

export const MAX_MODULE_TITLE_CHARS = 80;
export const MAX_PROVIDED_ITEMS = 50;
export const MAX_PROVIDED_ITEM_CHARS = 200;
export const MAX_HOOKS = 20;
