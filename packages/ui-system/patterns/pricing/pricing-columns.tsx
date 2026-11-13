"use client";

import { useState } from "react";
import { MAX_PLANS } from "@/components/patterns/pricing/constants";
import { PricingCard, type PricingPlan } from "@/components/patterns/pricing/pricing-card";

export interface PricingColumnsProps {
  heading: string;
  yearlyLabel?: string;
  monthlyLabel?: string;
  yearlySaving?: string;
  defaultBilling?: "yearly" | "monthly";
  plans: readonly PricingPlan[];
}

export function PricingColumns({ heading, yearlyLabel = "Yearly", monthlyLabel = "Monthly", yearlySaving, defaultBilling = "yearly", plans }: PricingColumnsProps) {
  const [billing, setBilling] = useState(defaultBilling);
  return (
    <section data-section="pricing.columns" className="bg-background py-16 text-foreground md:py-24">
      <div className="mx-auto max-w-screen-xl px-4 md:px-8">
        <div className="text-center">
          <h2 className="font-heading text-5xl font-extrabold tracking-tight md:text-7xl">{heading}</h2>
          <div className="mt-10 inline-flex rounded-full bg-muted p-1" role="group" aria-label="Billing period">
            <button type="button" onClick={() => setBilling("yearly")} aria-pressed={billing === "yearly"} className={`rounded-full px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${billing === "yearly" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
              {yearlyLabel}{yearlySaving && <span className="ml-1.5 text-primary">{yearlySaving}</span>}
            </button>
            <button type="button" onClick={() => setBilling("monthly")} aria-pressed={billing === "monthly"} className={`rounded-full px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${billing === "monthly" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
              {monthlyLabel}
            </button>
          </div>
        </div>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {plans.slice(0, MAX_PLANS).map((plan) => <PricingCard key={plan.name} plan={plan} billing={billing} />)}
        </div>
      </div>
    </section>
  );
}
