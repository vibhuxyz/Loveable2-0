import { PlanComparison } from "@/shared/plan-comparison";

export function PricingSection({ onStart }: { onStart: () => void }) {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="bg-stone-200 text-stone-900">
      <div aria-hidden="true" className="h-24 bg-linear-to-b from-background-deep to-stone-200 sm:h-36" />
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-10 sm:py-16">
        <h2 id="pricing-title" className="mb-10 text-center text-4xl font-semibold tracking-tighter sm:text-5xl">
          Choose your plan
        </h2>
        <PlanComparison kind="landing" onStart={onStart} />
      </div>
      <div aria-hidden="true" className="h-24 bg-linear-to-b from-stone-200 to-background sm:h-36" />
    </section>
  );
}
