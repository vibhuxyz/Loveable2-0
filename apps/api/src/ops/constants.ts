export const MAX_TABLE_ROWS = 40;
export const MAX_BARS = 24;
export const MAX_EVENTS = 80;
export const MAX_ERROR_GROUPS = 12;
export const MAX_DETAIL_CHARS = 160;
export const MAX_MESSAGES = 500;
export const MAX_JOBS_FOR_STATS = 200;
export const STALE_AFTER_MS = 60_000;
export const HEALTH_TIMEOUT_MS = 1_500;
export const FIRST_REPLY_TARGET_MS = 3_000;
export const JOB_P50_TARGET_MS = 30_000;
export const JOB_P95_TARGET_MS = 60_000;

export const TERMINAL_JOB_STATUSES = ["SUCCEEDED", "FAILED", "CANCELLED"] as const;
export const ACTIVE_JOB_STATUSES = [
  "QUEUED",
  "PROVISIONING",
  "RUNNING",
  "AWAITING_APPROVAL",
  "VERIFYING",
] as const satisfies readonly string[];
export const FAILED_JOB_STATUS = "FAILED";

export const AGENT_HEALTH_URL =
  process.env.AGENT_HEALTH_URL ?? "http://127.0.0.1:3003/healthz";
