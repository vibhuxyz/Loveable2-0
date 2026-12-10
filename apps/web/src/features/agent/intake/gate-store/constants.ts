import type { IntakeStatus } from "../types";

export const STORAGE_KEY = "appwright:intake-gates";
export const STORAGE_VERSION = 1;
export const MAX_STORED_SESSIONS = 10;
export const INTERRUPTED_ERROR = "This step stopped when the page reloaded. Try again.";
export const WORKING_STATUSES: ReadonlySet<IntakeStatus> = new Set(["checking", "planning"]);
export const KNOWN_STATUSES: ReadonlySet<string> = new Set<IntakeStatus>([
  "checking",
  "asking",
  "planning",
  "reviewing-plan",
  "choosing-theme",
  "sent",
]);
