import { INR_REFERENCE, PLAN_IDS } from "@repo/contracts";
import { rateDate } from "@/shared/lib";
import { PlanCard } from "./PlanCard";
import type { PlanActions } from "./types";

export function PlanComparison(actions: PlanActions) {
  return (
    <div className="text-left text-stone-950">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {PLAN_IDS.map((id) => <PlanCard key={id} id={id} actions={actions} />)}
      </div>
      <p className="mt-4 text-center text-xs leading-5 text-stone-600">
        Prices are in USD. INR estimates use the exchange rate from {rateDate.format(new Date(INR_REFERENCE.date))}.
      </p>
    </div>
  );
}
