import { useState } from "react";
import { Compass, Gift, Rocket, Sparkles } from "lucide-react";
import { PLAN_CATALOG, PLAN_CREDIT_OPTIONS_USD, PLAN_IDS, type PlanId } from "@repo/contracts";
import { formatPlanAmount } from "@/shared/lib";
import { AnnualSwitch } from "./AnnualSwitch";
import { Benefits } from "./Benefits";
import { BuildingBalance } from "./BuildingBalance";
import type { PlanActions } from "./types";

const DETAILS = {
  FREE: { Icon: Gift, intro: "Try your first web app." },
  GO: { Icon: Rocket, intro: "Build a personal project." },
  PRO: { Icon: Compass, intro: "Launch sites for clients." },
  MAX: { Icon: Sparkles, intro: "Run a larger portfolio." },
} as const;

function actionState(id: PlanId, actions: PlanActions) {
  const label = id === "FREE" ? "Start free" : `Choose ${PLAN_CATALOG[id].name}`;
  if (actions.kind === "landing") return { label, isDisabled: false, isSelectable: false };
  if (actions.currentPlan === id) return { label: "Current plan", isDisabled: true, isSelectable: false };
  if (PLAN_IDS.indexOf(id) < PLAN_IDS.indexOf(actions.currentPlan)) {
    return { label: "Included", isDisabled: true, isSelectable: false };
  }
  return { label, isDisabled: actions.isPending, isSelectable: true };
}

function PlanPrice({ id, isAnnual }: { id: PlanId; isAnnual: boolean }) {
  const { monthly, annualPerMonth } = PLAN_CATALOG[id];
  const price = isAnnual && annualPerMonth ? annualPerMonth : monthly;
  return (
    <div aria-live="polite" className="my-5">
      <p className="text-sm text-stone-600">
        <strong className="text-4xl font-semibold tracking-tight text-stone-950">{formatPlanAmount(price.usd, "USD")}</strong> / month
      </p>
      <p className="mt-1 min-h-10 text-sm text-stone-600">
        ≈ {formatPlanAmount(price.estimatedInr, "INR")} / month
        {isAnnual && " · billed annually"}
      </p>
    </div>
  );
}

export function PlanCard({ id, actions }: { id: PlanId; actions: PlanActions }) {
  const [isAnnual, setAnnual] = useState(false);
  const [creditsUsd, setCreditsUsd] = useState<number | undefined>(PLAN_CREDIT_OPTIONS_USD[id][0]);
  const { Icon, intro } = DETAILS[id];
  const { name, annualPerMonth } = PLAN_CATALOG[id];
  const { label, isDisabled, isSelectable } = actionState(id, actions);
  function select() {
    if (actions.kind === "landing") return actions.onStart();
    if (id !== "FREE" && creditsUsd !== undefined) actions.onSelect({ plan: id, creditsUsd });
  }
  return (
    <article data-featured={id === "PRO"}
      className="flex min-w-0 flex-col rounded-2xl border border-stone-200 bg-stone-50 p-5 shadow-sm shadow-stone-900/5 data-[featured=true]:border-violet-300 data-[featured=true]:ring-1 data-[featured=true]:ring-violet-300">
      <div className="flex min-h-10 items-center justify-between gap-x-2">
        <h3 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          {name}<Icon aria-hidden className="size-4" />
        </h3>
        {annualPerMonth && <AnnualSwitch name={name} isAnnual={isAnnual} onToggle={() => setAnnual(!isAnnual)} />}
      </div>
      <p className="text-sm text-stone-600">{intro}</p>
      <PlanPrice id={id} isAnnual={isAnnual} />
      <BuildingBalance id={id} creditsUsd={creditsUsd} isSelectable={isSelectable}
        isDisabled={isDisabled} onChange={setCreditsUsd} />
      <div className="mt-4 border-t border-stone-200 pt-4">
        <Benefits id={id} />
      </div>
      <div className="mt-auto pt-6">
        <button type="button" disabled={isDisabled} onClick={select} data-featured={id === "PRO"}
          className="min-h-11 w-full cursor-pointer rounded-xl bg-stone-900 px-3 text-sm font-semibold text-white hover:bg-stone-700 disabled:cursor-default disabled:bg-stone-200 disabled:text-stone-600 data-[featured=true]:bg-violet-800 data-[featured=true]:hover:bg-violet-900">
          {label}
        </button>
      </div>
    </article>
  );
}
