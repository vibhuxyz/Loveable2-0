import { PLAN_CATALOG, hostingLimitsFor, type PlanId } from "@repo/contracts";
import type { SiteGateDecision, SiteGateInput } from "./types";

function siteWord(count: number): string {
  return count === 1 ? "site" : "sites";
}

export function decideSiteGate(input: SiteGateInput): SiteGateDecision {
  if (input.hostingMode === "BYO" || input.hasSite) return { ok: true };
  const { platformSites } = hostingLimitsFor(input.plan);
  if (input.siteCount < platformSites) return { ok: true };
  return {
    ok: false,
    code: "SITE_LIMIT_REACHED",
    message: siteLimitMessage(input.plan, platformSites),
    details: { plan: input.plan, platformSites },
  };
}

function siteLimitMessage(plan: PlanId, platformSites: number): string {
  if (platformSites === 0) return `The ${PLAN_CATALOG[plan].name} plan does not include hosted sites. Upgrade to deploy.`;
  return `The ${PLAN_CATALOG[plan].name} plan includes ${platformSites} hosted ${siteWord(platformSites)}, and all are in use. Upgrade to host more.`;
}
