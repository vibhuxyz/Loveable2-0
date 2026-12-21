import { useState } from "react";
import { Compass, Gift, Rocket, Sparkles } from "lucide-react";
import {
  INR_REFERENCE, PLAN_CATALOG, PLAN_CREDIT_OPTIONS_USD, PLAN_IDS,
  type PlanId, type UpgradePlanRequest,
} from "@repo/contracts";
import { formatPlanAmount, rateDate } from "@/shared/lib";
import { AnnualSwitch } from "./AnnualSwitch";
import { Benefits } from "./Benefits";

type Actions =
  | { kind: "landing"; onStart: () => void }
  | { kind: "upgrade"; currentPlan: PlanId; isPending: boolean; onSelect: (request: UpgradePlanRequest) => void };

const DETAILS = {
  FREE: { Icon: Gift, intro: "Try your first web app." },
  GO: { Icon: Rocket, intro: "Build a personal project." },
  PRO: { Icon: Compass, intro: "Launch sites for clients." },
  MAX: { Icon: Sparkles, intro: "Run a larger portfolio." },
} as const;

function PlanAction({ id, actions }: { id: PlanId; actions: Actions }) {
  const [choice, setChoice] = useState(0);
  const options = PLAN_CREDIT_OPTIONS_USD[id];
  const creditsUsd = options[choice];
  const name = PLAN_CATALOG[id].name;
  const isCurrent = actions.kind === "upgrade" && actions.currentPlan === id;
  const isLower = actions.kind === "upgrade" && PLAN_IDS.indexOf(id) < PLAN_IDS.indexOf(actions.currentPlan);
  const isDisabled = actions.kind === "upgrade" && (actions.isPending || isCurrent || isLower);
  const label = id === "FREE" ? "Start free" : `Choose ${name}`;
  function select() {
    if (actions.kind === "landing") return actions.onStart();
    if (id !== "FREE" && creditsUsd !== undefined) actions.onSelect({ plan: id, creditsUsd });
  }
  return (
    <div className="mt-auto grid gap-4 pt-8">
      {actions.kind === "upgrade" && options.length > 1 && !isCurrent && !isLower && (
        <label className="grid gap-1 text-xs font-medium text-stone-700">
          Building balance
          <select aria-label={`${name} building balance`} disabled={isDisabled} value={choice}
            onChange={(event) => setChoice(event.currentTarget.selectedIndex)}
            className="rounded-lg border border-stone-300 bg-stone-50 p-2 text-sm">
            {options.map((value, index) => (
              <option key={value} value={index}>{formatPlanAmount(String(value), "USD")}</option>
            ))}
          </select>
        </label>
      )}
      <button type="button" disabled={isDisabled} onClick={select} data-featured={id === "PRO"}
        className="min-h-11 cursor-pointer rounded-xl bg-stone-900 px-3 text-sm font-semibold text-white hover:bg-stone-700 disabled:cursor-default disabled:opacity-50 data-[featured=true]:bg-violet-800 data-[featured=true]:hover:bg-violet-900">
        {isCurrent ? "Current plan" : isLower ? "Included" : label}
      </button>
    </div>
  );
}

function PlanCard({ id, actions }: { id: PlanId; actions: Actions }) {
  const [isAnnual, setAnnual] = useState(false);
  const { Icon, intro } = DETAILS[id];
  const { name, monthly, annualPerMonth } = PLAN_CATALOG[id];
  const price = isAnnual && annualPerMonth ? annualPerMonth : monthly;
  return (
    <article data-featured={id === "PRO"}
      className="flex min-w-0 flex-col rounded-2xl border border-stone-200 bg-stone-50 p-5 shadow-sm shadow-stone-900/5 data-[featured=true]:border-violet-300 lg:p-6">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-2">
        <h3 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          {name}<Icon aria-hidden className="size-4" />
        </h3>
        {annualPerMonth && <AnnualSwitch name={name} isAnnual={isAnnual} onToggle={() => setAnnual(!isAnnual)} />}
      </div>
      <p className="text-sm text-stone-600">{intro}</p>
      <div aria-live="polite" className="my-8">
        <p className="text-sm text-stone-600">
          <strong className="text-4xl font-semibold tracking-tight text-stone-950">{formatPlanAmount(price.usd, "USD")}</strong> / month
        </p>
        <p className="mt-1 text-sm text-stone-600">
          ≈ {formatPlanAmount(price.estimatedInr, "INR")} / month{isAnnual && " · billed annually"}
        </p>
      </div>
      <Benefits id={id} />
      <PlanAction id={id} actions={actions} />
    </article>
  );
}

export function PlanComparison(actions: Actions) {
  return (
    <div className="text-left text-stone-950">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {PLAN_IDS.map((id) => <PlanCard key={id} id={id} actions={actions} />)}
      </div>
      <p className="mt-5 text-center text-xs leading-5 text-stone-600">
        Prices are in USD. INR estimates use the exchange rate from {rateDate.format(new Date(INR_REFERENCE.date))}.
      </p>
    </div>
  );
}
