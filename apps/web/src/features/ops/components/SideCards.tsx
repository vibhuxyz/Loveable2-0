import type { OpsCost, OpsErrorGroup, OpsPurposeSpend } from "@repo/contracts";
import { formatCreditsPrecise } from "@/shared/lib/formatters";
import { SpendByPurposeCard } from "./SpendByPurposeCard";

export function SideCards({
  totalErrors,
  groups,
  cost,
  spendByPurpose,
}: {
  totalErrors: number;
  groups: readonly OpsErrorGroup[];
  cost: OpsCost;
  spendByPurpose: readonly OpsPurposeSpend[];
}) {
  return (
    <div className="mt-8 grid gap-3 lg:grid-cols-2">
      <article className="rounded-xl border border-border p-4">
        <p className="text-[11px] text-muted">Errors and warnings</p>
        <p className="mt-2 text-3xl font-semibold">{totalErrors}</p>
        <div className="mt-3 space-y-1 text-[11px]">
          {groups.length === 0 ? <p className="text-muted">No failed jobs in this window</p> : null}
          {groups.map((group) => (
            <p key={group.key} className="text-danger">
              {group.key}: {group.count}
            </p>
          ))}
        </div>
      </article>
      <article className="rounded-xl border border-border p-4">
        <p className="text-[11px] text-muted">Billing across your projects</p>
        <p className="mt-2 text-3xl font-semibold">{formatCreditsPrecise(cost.credits)}</p>
        <p className="mt-3 text-[11px] text-muted">
          {cost.credits.toLocaleString()} credits on {cost.jobCount} jobs
        </p>
        <p className="text-[11px] text-muted">
          Tokens in {cost.tokenIn.toLocaleString()} · out {cost.tokenOut.toLocaleString()}
        </p>
      </article>
      <SpendByPurposeCard rows={spendByPurpose} />
    </div>
  );
}
