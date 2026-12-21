import type { PlanId } from "../billing";

export interface HostingLimits {
  readonly platformSites: number;
  readonly monthlyPageViewsPerSite: number;
  readonly customDomainsPerSite: number;
}

export const PLAN_HOSTING_LIMITS = {
  FREE: { platformSites: 1, monthlyPageViewsPerSite: 10_000, customDomainsPerSite: 0 },
  GO: { platformSites: 1, monthlyPageViewsPerSite: 10_000, customDomainsPerSite: 0 },
  PRO: { platformSites: 10, monthlyPageViewsPerSite: 250_000, customDomainsPerSite: 5 },
  MAX: { platformSites: 50, monthlyPageViewsPerSite: 1_000_000, customDomainsPerSite: 20 },
} as const satisfies Record<PlanId, HostingLimits>;

export const PAGE_VIEW_WARNING_RATIO = 0.8;

export function hostingLimitsFor(plan: PlanId): HostingLimits {
  return PLAN_HOSTING_LIMITS[plan];
}

export function isOverPageViewLimit(pageViews: number, plan: PlanId): boolean {
  return pageViews >= hostingLimitsFor(plan).monthlyPageViewsPerSite;
}

export function isNearPageViewLimit(pageViews: number, plan: PlanId): boolean {
  return pageViews >= hostingLimitsFor(plan).monthlyPageViewsPerSite * PAGE_VIEW_WARNING_RATIO;
}
