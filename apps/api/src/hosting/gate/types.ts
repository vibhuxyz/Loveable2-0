import type { PlanId } from "@repo/contracts";
import type { Project } from "@repo/db";

export interface SiteGateInput {
  readonly hostingMode: Project["hostingMode"];
  readonly hasSite: boolean;
  readonly siteCount: number;
  readonly plan: PlanId;
}

export type SiteGateDecision =
  | { ok: true }
  | {
      ok: false;
      code: "SITE_LIMIT_REACHED";
      message: string;
      details: { plan: PlanId; platformSites: number };
    };
