import { Check } from "lucide-react";
import { MAX_PLAN_FEATURES } from "@/components/patterns/pricing/constants";

export interface PricingPlan {
  name: string;
  description: string;
  monthly: Price;
  yearly: Price;
  action: { label: string; href: string };
  features: readonly string[];
}

export interface Price {
  amount: string;
  period: string;
  compareAtAmount?: string;
}

function PlanPrice({ price }: { price: Price }) {
  return (
    <p className="mt-10 flex items-baseline gap-2">
      <span className="font-heading text-5xl font-extrabold tracking-tight text-foreground md:text-6xl">{price.amount}</span>
      <span className="text-lg font-medium text-foreground">/{price.period}</span>
      {price.compareAtAmount && <s className="text-base text-muted-foreground">{price.compareAtAmount}</s>}
    </p>
  );
}

export function PricingCard({ plan, billing }: { plan: PricingPlan; billing: "monthly" | "yearly" }) {
  const price = plan[billing];
  return (
    <article className="flex flex-col rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-sm md:p-8">
      <div>
        <h3 className="font-heading text-3xl font-bold tracking-tight">{plan.name}</h3>
        <p className="mt-1 text-lg text-muted-foreground">{plan.description}</p>
      </div>
      <PlanPrice price={price} />
      <a href={plan.action.href} className="mt-10 inline-flex h-12 items-center justify-center rounded-full bg-foreground px-6 text-base font-semibold text-background transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        {plan.action.label}
      </a>
      <ul className="mt-7 space-y-4 text-base leading-snug">
        {plan.features.slice(0, MAX_PLAN_FEATURES).map((feature) => (
          <li key={feature} className="flex gap-3"><Check aria-hidden="true" className="mt-0.5 size-5 shrink-0" />{feature}</li>
        ))}
      </ul>
    </article>
  );
}
