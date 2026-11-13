"use client";

import { useState } from "react";
import { MAX_PLANS } from "@/components/patterns/pricing/constants";
import { PricingCard } from "@/components/patterns/pricing/pricing-card";
import type { BillingPeriod, PricingColumnsContent } from "@/components/patterns/pricing/schema";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const TRIGGER_CLASS = "rounded-full px-5 py-2.5 text-sm font-semibold";

function isBillingPeriod(value: string): value is BillingPeriod {
  return value === "yearly" || value === "monthly";
}

export function PricingColumns({ heading, yearlyLabel = "Yearly", monthlyLabel = "Monthly", yearlySaving, defaultBilling = "yearly", plans }: PricingColumnsContent) {
  const [billing, setBilling] = useState<BillingPeriod>(defaultBilling);
  return (
    <section data-section="pricing.columns" className="bg-background py-16 text-foreground md:py-24">
      <div className="mx-auto max-w-screen-xl px-4 md:px-8">
        <div className="flex flex-col items-center gap-10 text-center">
          <h2 className="font-heading text-5xl font-extrabold tracking-tight md:text-7xl">{heading}</h2>
          <Tabs value={billing} onValueChange={(value) => isBillingPeriod(value) && setBilling(value)}>
            <TabsList aria-label="Billing period" className="h-auto rounded-full">
              <TabsTrigger value="yearly" className={TRIGGER_CLASS}>
                {yearlyLabel}{yearlySaving && <span className="ml-1.5 text-primary">{yearlySaving}</span>}
              </TabsTrigger>
              <TabsTrigger value="monthly" className={TRIGGER_CLASS}>{monthlyLabel}</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {plans.slice(0, MAX_PLANS).map((plan) => <PricingCard key={plan.name} plan={plan} billing={billing} />)}
        </div>
      </div>
    </section>
  );
}
