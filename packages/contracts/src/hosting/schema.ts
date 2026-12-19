import { z } from "zod";
import { PlanIdSchema } from "../billing";

export const HOSTING_MODES = ["PLATFORM", "BYO"] as const;
export const HOSTING_STATES = ["ACTIVE", "PAUSED_QUOTA"] as const;

export const ProjectHostingSchema = z.object({
  mode: z.enum(HOSTING_MODES),
  state: z.enum(HOSTING_STATES),
  plan: PlanIdSchema,
  isDeployed: z.boolean(),
  period: z.object({ start: z.string(), end: z.string() }),
  pageViews: z.number().int().nonnegative(),
  limits: z.object({
    platformSites: z.number().int().nonnegative(),
    monthlyPageViewsPerSite: z.number().int().nonnegative(),
    customDomainsPerSite: z.number().int().nonnegative(),
  }),
  sitesUsed: z.number().int().nonnegative(),
  isNearLimit: z.boolean(),
});

export type ProjectHosting = z.infer<typeof ProjectHostingSchema>;
