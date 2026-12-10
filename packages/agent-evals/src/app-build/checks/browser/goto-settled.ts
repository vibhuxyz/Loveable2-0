import { errors, type Page } from "playwright-core";
import { PAGE_SETTLE_TIMEOUT_MS } from "./constants";

export type Navigation = { readonly ok: true; readonly status: number | null } | { readonly ok: false; readonly reason: string };

export async function gotoSettled(page: Page, url: string): Promise<Navigation> {
  try {
    const response = await page.goto(url, { waitUntil: "load", timeout: PAGE_SETTLE_TIMEOUT_MS });
    await page.waitForLoadState("networkidle", { timeout: PAGE_SETTLE_TIMEOUT_MS });
    return { ok: true, status: response?.status() ?? null };
  } catch (error) {
    if (error instanceof errors.TimeoutError) return { ok: false, reason: `${url} did not finish loading within ${PAGE_SETTLE_TIMEOUT_MS} ms` };
    throw error;
  }
}
