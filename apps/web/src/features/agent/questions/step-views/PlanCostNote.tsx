import { useBalance } from "@/features/billing/hooks/useCredits";
import { useBillingModalStore } from "@/features/billing/store/billingModalStore";
import { Button } from "@/shared/components/ui/Button";
import { formatCredits } from "@/shared/lib/formatters";

export function PlanCostNote({ estimatedCostCredits }: { estimatedCostCredits: number }) {
  const balance = useBalance();
  const openAddCredits = useBillingModalStore((s) => s.openAddCredits);
  const isShort = balance < estimatedCostCredits;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-soft bg-surface-2 px-3 py-2 text-xs">
      <p className="text-foreground-secondary">
        This build costs about <span className="font-semibold text-foreground">{formatCredits(estimatedCostCredits)}</span>.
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
