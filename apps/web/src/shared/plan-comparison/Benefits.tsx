import { Check } from "lucide-react";
import { canAccessCodebase, hostingLimitsFor, PLAN_CREDIT_OPTIONS_USD, PLAN_MODEL_CATEGORIES, type PlanId } from "@repo/contracts";
import { formatPlanAmount, planCount } from "@/shared/lib";

const MODEL_NAMES = { efficient: "Efficient", standard: "Standard", frontier: "Frontier" };

export function Benefits({ id }: { id: PlanId }) {
  const { platformSites, monthlyPageViewsPerSite, customDomainsPerSite } = hostingLimitsFor(id);
  const [base] = PLAN_CREDIT_OPTIONS_USD[id];
  const items = [
    ...(base ? [`${formatPlanAmount(String(base), "USD")} starting building balance`] : []),
    "Web app builder",
    ...PLAN_MODEL_CATEGORIES[id].map((category) => `${MODEL_NAMES[category]} models`),
    ...(canAccessCodebase(id) ? ["Source code downloads"] : []),
    `${platformSites} hosted ${platformSites === 1 ? "site" : "sites"}`,
    `${planCount.format(monthlyPageViewsPerSite)} monthly views per site`,
    ...(customDomainsPerSite ? [`${customDomainsPerSite} custom domains per site`] : []),
  ];
  return (
    <ul className="grid gap-3.5 text-sm leading-5 text-stone-800">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5">
          <Check className="mt-0.5 size-4 shrink-0" strokeWidth={2.4} aria-hidden />
          {item}
        </li>
      ))}
    </ul>
  );
}
