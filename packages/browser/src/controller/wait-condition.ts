import type { Page } from "playwright-core";
import type { WaitCondition } from "./types";

export async function waitForCondition(page: Page, condition: WaitCondition, timeoutMs: number): Promise<string> {
  switch (condition.kind) {
    case "text":
      await page.getByText(condition.text).first().waitFor({ state: "visible", timeout: timeoutMs });
      return `Text "${condition.text}" is visible`;
    case "text-gone":
      await page.getByText(condition.text).first().waitFor({ state: "hidden", timeout: timeoutMs });
      return `Text "${condition.text}" is no longer visible`;
    case "url-contains":
      await page.waitForURL((url) => url.href.includes(condition.fragment), { timeout: timeoutMs });
      return `URL now contains "${condition.fragment}"`;
    case "network-idle":
      await page.waitForLoadState("networkidle", { timeout: timeoutMs });
      return "Network is idle";
    default: {
      const unreachable: never = condition;
      return unreachable;
    }
  }
}
