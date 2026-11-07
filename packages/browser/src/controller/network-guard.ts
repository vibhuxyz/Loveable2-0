import type { BrowserContext } from "playwright-core";
import { checkNavigation, checkSubresource } from "./origin-policy";

export interface NetworkGuard {
  blockedRequests(): readonly string[];
}

const MAX_BLOCKED_RECORDED = 50;

export async function installNetworkGuard(context: BrowserContext, allowed: ReadonlySet<string>): Promise<NetworkGuard> {
  const blocked: string[] = [];
  await context.route("**/*", async (route) => {
    const request = route.request();
    const isNavigation = request.isNavigationRequest();
    const verdict = isNavigation ? checkNavigation(request.url(), allowed) : checkSubresource(request.url(), allowed);
    if (verdict.allow) {
      await route.continue();
      return;
    }
    if (blocked.length < MAX_BLOCKED_RECORDED) blocked.push(`${request.method()} ${request.url().slice(0, 120)}: ${verdict.reason}`);
    await route.abort(isNavigation ? "aborted" : "blockedbyclient");
  });
  return { blockedRequests: () => blocked };
}
