export const MODULES_BY_TASK_TYPE = {
  auth: ["auth", "rbac"],
  admin: ["crud"],
  payment: ["payments"],
  media: ["images"],
} as const;

export const CONFIG_FILES_BY_TASK_TYPE = {
  auth: ["src/modules/auth/config.ts", "src/modules/rbac/config.ts"],
  admin: ["src/modules/crud/config.ts"],
  payment: ["src/modules/payments/config.ts"],
  media: ["src/modules/images/config.ts"],
  page: ["src/page-configs/home.page.ts"],
} as const;

export const HOME_ROUTE = "/";
export const MODULE_AGENT_TOOL_NAMES: readonly string[] = ["list_files", "read_file", "update_config"];
export const DEFAULT_SITE_NAME = "My site";
export const MAX_HERO_TITLE_CHARS = 120;
export const MAX_PROMPT_ENTITIES = 12;
export const MAX_PROMPT_FIELDS = 20;
export const MAX_PROMPT_PAGES = 12;
export const MAX_PROMPT_IMAGES = 10;
export const MAX_IMAGE_ALT_CHARS = 200;
export const HERO_IMAGE_PURPOSE = "hero";
export const MAX_PURPOSE_CHARS = 160;
export const PACKAGE_MANIFEST_PATH = "package.json";
