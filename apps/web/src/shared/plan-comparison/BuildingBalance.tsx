import { PLAN_CATALOG, PLAN_CREDIT_OPTIONS_USD, type PlanId } from "@repo/contracts";
import { formatPlanAmount } from "@/shared/lib";

interface BuildingBalanceProps {
  id: PlanId;
  creditsUsd: number | undefined;
  isSelectable: boolean;
  isDisabled: boolean;
  onChange: (creditsUsd: number) => void;
}

export function BuildingBalance({ id, creditsUsd, isSelectable, isDisabled, onChange }: BuildingBalanceProps) {
  const options = PLAN_CREDIT_OPTIONS_USD[id];
  if (creditsUsd === undefined) return <div aria-hidden className="hidden min-h-16 sm:block" />;
  return (
    <div className="grid min-h-16 content-start gap-1 text-xs font-medium text-stone-600">
      Starting building balance
      {isSelectable && options.length > 1 ? (
        <select aria-label={`${PLAN_CATALOG[id].name} building balance`} disabled={isDisabled} value={creditsUsd}
          onChange={(event) => onChange(Number(event.currentTarget.value))}
          className="h-10 rounded-lg border border-stone-300 bg-white px-2 text-sm text-stone-950">
          {options.map((value) => (
            <option key={value} value={value}>{formatPlanAmount(String(value), "USD")}</option>
          ))}
        </select>
      ) : (
        <span className="flex h-10 items-center text-sm font-semibold text-stone-950">
          {formatPlanAmount(String(creditsUsd), "USD")}
        </span>
      )}
    </div>
  );
}
