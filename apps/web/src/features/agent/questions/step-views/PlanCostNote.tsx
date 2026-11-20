import { creditsToCents } from "@repo/contracts";
import { useBalance } from "@/features/billing/hooks/useCredits";
import { useBillingModalStore } from "@/features/billing/store/billingModalStore";
import { Button } from "@/shared/components/ui/Button";
import { formatCredits, formatUsd } from "@/shared/lib/formatters";

const CENTS_PER_USD = 100;

export function PlanCostNote({ estimatedCostCents }: { estimatedCostCents: number }) {
  const balance = useBalance();
  const openAddCredits = useBillingModalStore((s) => s.openAddCredits);
  const isShort = creditsToCents(balance) < estimatedCostCents;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-soft bg-surface-2 px-3 py-2 text-xs">
      <p className="text-foreground-secondary">
        This build costs about <span className="font-semibold text-foreground">{formatUsd(estimatedCostCents / CENTS_PER_USD)}</span>.
        You have <span className="font-semibold text-foreground">{formatCredits(balance)}</span>.
      </p>
      {isShort && (
        <Button variant="premium" size="sm" onClick={openAddCredits}>
          Add credits
        </Button>
      )}
    </div>
  );
}
