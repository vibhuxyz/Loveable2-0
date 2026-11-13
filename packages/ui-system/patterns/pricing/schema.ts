import { z } from "zod";
import { BODY_CHARS, HEADING_CHARS, LinkSchema, text } from "@/components/patterns/page/content/shared";
import { MAX_PLAN_FEATURES, MAX_PLANS } from "./constants";

const PriceSchema = z.strictObject({ amount: text(40), period: text(20), compareAtAmount: text(40).optional() });
const PlanSchema = z.strictObject({
  name: text(40),
  description: text(100),
  monthly: PriceSchema,
  yearly: PriceSchema,
  action: LinkSchema,
  features: z.array(text(BODY_CHARS)).min(1).max(MAX_PLAN_FEATURES),
});

export const PricingColumnsContentSchema = z.strictObject({
  heading: text(HEADING_CHARS),
  yearlyLabel: text(30).optional(),
  monthlyLabel: text(30).optional(),
  yearlySaving: text(40).optional(),
  defaultBilling: z.enum(["yearly", "monthly"]).optional(),
  plans: z.array(PlanSchema).min(2).max(MAX_PLANS),
});

export type Price = z.infer<typeof PriceSchema>;
export type PricingPlan = z.infer<typeof PlanSchema>;
export type PricingColumnsContent = z.infer<typeof PricingColumnsContentSchema>;
export type BillingPeriod = NonNullable<PricingColumnsContent["defaultBilling"]>;
