import { Check } from "lucide-react";
import { MODEL_MODES, PLAN_HOSTING_LIMITS } from "@repo/contracts";
import { Button } from "@/shared/components/ui/Button";
import { GO_CREDITS_USD, GO_ESTIMATED_APPS, GO_PRICE_USD } from "../go-plan";


const GO_FEATURES = [
  `$${GO_CREDITS_USD} building balance, about ${GO_ESTIMATED_APPS} apps`,
  `${PLAN_HOSTING_LIMITS.GO.platformSites} deployed app`,
  `${MODEL_MODES.standard.name} models`,
] as const;

export function PricingGoCard({
  isLoading,
  isDisabled,
  onSelect,
}: {
  isLoading: boolean;
  isDisabled: boolean;
  onSelect: () => void;
}) {
  return (
    <div className="mt-5 flex flex-col gap-4 rounded-3xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-baseline gap-3">
        <span className="text-2xl font-black tracking-tight text-foreground">GO</span>
        <span className="text-xl font-bold text-foreground">${GO_PRICE_USD}</span>
        <span className="text-xs text-muted">per month</span>
      </div>
      <ul className="flex flex-col gap-2 text-xs text-foreground sm:flex-row sm:gap-4">
        {GO_FEATURES.map((feature) => (
          <li key={feature} className="flex items-center gap-1.5">
            <Check className="size-3.5 shrink-0 text-lime" />
            {feature}
          </li>
        ))}
      </ul>
      <Button variant="secondary" disabled={isDisabled} onClick={onSelect}>
        {isLoading ? "Processing…" : "Choose Go"}
      </Button>
    </div>
  );
}
