import { prisma } from "@repo/db";
import { PLATFORM_CONFIG, platformCredentials, type VercelCredentials } from "../../vercel";
import { billingPeriodAt, pageViewsInPeriod, type BillingPeriod } from "../usage";
import { applyHostingAction } from "./apply-hosting-action";
import { decideHostingAction } from "./decide-hosting-action";

const PAGE_SIZE = 200;
const ACTION_CONCURRENCY = 4;

export interface EnforcementSummary {
  readonly checked: number;
  readonly paused: number;
  readonly resumed: number;
  readonly failed: number;
}

type SitePage = Awaited<ReturnType<typeof loadSitePage>>;

function loadSitePage(afterId: string | null) {
  return prisma.project.findMany({
    where: { hostingMode: "PLATFORM", vercelProjectId: { not: null }, ...(afterId ? { id: { gt: afterId } } : {}) },
    orderBy: { id: "asc" },
    take: PAGE_SIZE,
    select: { id: true, vercelProjectId: true, hostingState: true, user: { select: { plan: true } } },
  });
}

async function enforcePage(credentials: VercelCredentials, page: SitePage, period: BillingPeriod): Promise<EnforcementSummary> {
  const usage = await pageViewsInPeriod(page.map((site) => site.id), period);
  const pending = page.flatMap((site) => {
    const action = decideHostingAction({ state: site.hostingState, pageViews: usage.get(site.id) ?? 0, plan: site.user.plan });
    return action !== "none" && site.vercelProjectId ? [{ site: { id: site.id, vercelProjectId: site.vercelProjectId }, action }] : [];
  });
  const totals = { checked: page.length, paused: 0, resumed: 0, failed: 0 };
  for (let start = 0; start < pending.length; start += ACTION_CONCURRENCY) {
    const batch = pending.slice(start, start + ACTION_CONCURRENCY);
    const results = await Promise.all(batch.map(({ site, action }) => applyHostingAction(credentials, site, action)));
    results.forEach((isApplied, index) => {
      const action = batch[index]?.action;
      if (!isApplied) totals.failed += 1;
      else if (action === "pause") totals.paused += 1;
      else totals.resumed += 1;
    });
  }
  return totals;
}

function addSummaries(a: EnforcementSummary, b: EnforcementSummary): EnforcementSummary {
  return { checked: a.checked + b.checked, paused: a.paused + b.paused, resumed: a.resumed + b.resumed, failed: a.failed + b.failed };
}

export async function enforceQuotas(now: Date, signal: AbortSignal): Promise<EnforcementSummary | null> {
  const credentials = platformCredentials(PLATFORM_CONFIG);
  if (!credentials.ok) return null;
  const period = billingPeriodAt(now);
  let summary: EnforcementSummary = { checked: 0, paused: 0, resumed: 0, failed: 0 };
  let afterId: string | null = null;
  while (!signal.aborted) {
    const page = await loadSitePage(afterId);
    summary = addSummaries(summary, await enforcePage(credentials.credentials, page, period));
    const lastId = page.at(-1)?.id;
    if (page.length < PAGE_SIZE || !lastId) break;
    afterId = lastId;
  }
  return summary;
}
