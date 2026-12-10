import type { BrowserCheckResult } from "@repo/browser";
import type { BrowserStatus } from "./types";

export function browserStatusOf(isEnabled: boolean, check: BrowserCheckResult | undefined): BrowserStatus {
  if (!isEnabled) return "disabled";
  if (!check) return "crashed";
  switch (check.status) {
    case "checked":
      return "checked";
    case "app-failed":
      return "app-failed";
    case "skipped":
      return check.cause === "no-pages" ? "no-pages" : "browser-unavailable";
    default: {
      const unreachable: never = check;
      return unreachable;
    }
  }
}
