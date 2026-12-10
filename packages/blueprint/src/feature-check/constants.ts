export const FEATURE_RESOURCE_PREFIX = "feature:";
export const CHECK_TITLE_PREFIX = "Check feature: ";
export const MAX_MISMATCHES = 40;
export const MAX_SCANNED_FILES = 200;
export const MAX_SOURCE_BYTES = 200_000;
export const UI_DIRS: ReadonlySet<string> = new Set(["src/components", "src/layouts", "src/navigation"]);
export const OTHER_API_PREFIXES: readonly string[] = ["/api/health", "/api/payments", "/api/admin", "/api/media", "/api/integrations"];
export const SOURCE_EXTENSION = /\.(tsx|ts|jsx|js)$/;
