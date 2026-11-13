import { Check } from "lucide-react";
import { MAX_PLAN_FEATURES } from "@/components/patterns/pricing/constants";
import type { BillingPeriod, Price, PricingPlan } from "@/components/patterns/pricing/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function PlanPrice({ price }: { price: Price }) {
  return (
    <p className="flex items-baseline gap-2">
      <span className="font-heading text-5xl font-extrabold tracking-tight text-foreground md:text-6xl">{price.amount}</span>
      <span className="text-lg font-medium text-foreground">/{price.period}</span>
      {price.compareAtAmount && <s className="text-base text-muted-foreground">{price.compareAtAmount}</s>}
    </p>
  );
}

export function PricingCard({ plan, billing }: { plan: PricingPlan; billing: BillingPeriod }) {
  return (
    <Card className="gap-8 p-2 md:p-4">
      <CardHeader>
        <CardTitle className="font-heading text-3xl font-bold tracking-tight">{plan.name}</CardTitle>
        <CardDescription className="text-lg">{plan.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-8">
        <PlanPrice price={plan[billing]} />
        <Button asChild size="lg" className="h-12 rounded-full text-base font-semibold">
          <a href={plan.action.href}>{plan.action.label}</a>
        </Button>
        <ul className="space-y-4 text-base leading-snug">
          {plan.features.slice(0, MAX_PLAN_FEATURES).map((feature) => (
            <li key={feature} className="flex gap-3"><Check aria-hidden="true" className="mt-0.5 size-5 shrink-0" />{feature}</li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
