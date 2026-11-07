import type { Page } from "playwright-core";
import { NAVIGATION_ATTEMPTS, NAVIGATION_TIMEOUT_MS, SETTLE_TIMEOUT_MS } from "./constants";
import { ControllerError } from "./errors";
import { checkNavigation } from "./origin-policy";
import { settle } from "./element-actions";

const RETRYABLE_PATTERN = /net::ERR_|Timeout/i;

export const NAVIGATION_DEADLINE_MS = NAVIGATION_ATTEMPTS * NAVIGATION_TIMEOUT_MS + SETTLE_TIMEOUT_MS * 2;

export async function navigateWithRetry(page: Page, url: string, allowed: ReadonlySet<string>): Promise<string> {
  const verdict = checkNavigation(url, allowed);
  if (!verdict.allow) throw new ControllerError("blocked-origin", `Navigation refused: ${verdict.reason}`);
  let lastError: unknown;
  for (let attempt = 1; attempt <= NAVIGATION_ATTEMPTS; attempt += 1) {
    try {
      const response = await page.goto(url, { waitUntil: "load", timeout: NAVIGATION_TIMEOUT_MS });
      await settle(page, SETTLE_TIMEOUT_MS);
      const status = response?.status();
      return status === undefined ? "Navigated" : `Navigated (HTTP ${status})`;
    } catch (error) {
      lastError = error;
      if (!(error instanceof Error) || !RETRYABLE_PATTERN.test(`${error.name} ${error.message}`)) throw error;
    }
  }
  throw lastError;
}
