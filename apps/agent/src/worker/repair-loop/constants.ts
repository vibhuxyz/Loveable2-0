import type { FindingKind } from "@repo/browser";

export const MAX_BROWSER_REPAIRS = 3;
export const STRATEGY_LADDER = ["targeted", "alternative", "widen"] as const;
export const RUNTIME_FINDING_KINDS: ReadonlySet<FindingKind> = new Set(["http-error", "page-error", "console-error", "navigation-failed", "hydration-mismatch"]);
export const EVIDENCE_TOOL_NAMES: ReadonlySet<string> = new Set(["app_http_request", "app_server_logs", "check_environment", "check_database"]);
export const EVIDENCE_TOOL_PREFIX = "browser_";
export const MUTATING_TOOL_NAMES: ReadonlySet<string> = new Set(["write_file", "edit_file", "bash", "eject", "update_config"]);
