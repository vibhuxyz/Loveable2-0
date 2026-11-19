export const POLL_INTERVAL_MS = 10_000;
export const BUILD_DEADLINE_MS = 40 * 60_000;
export const MAX_FAILED_TASKS_REPORTED = 20;
export const MAX_ERROR_CHARS = 400;
export const TERMINAL_JOB_STATUSES: readonly string[] = ["SUCCEEDED", "FAILED", "CANCELLED"];
export const PENDING_SLOT_STATUSES: readonly string[] = ["PENDING"];
export const DEFAULT_COST_CAP_USD = 1.5;
