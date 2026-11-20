import type { OpsPurposeSpend } from "@repo/contracts";
import { formatCreditsPrecise } from "@/shared/lib/formatters";
import { purposeLabel } from "../lib/purpose-labels";

export function SpendByPurposeCard({ rows }: { rows: readonly OpsPurposeSpend[] }) {
  return (
    <article className="rounded-xl border border-border p-4 lg:col-span-2">
      <p className="text-[11px] text-muted">Spend by purpose</p>
      {rows.length === 0 ? <p className="mt-3 text-[11px] text-muted">No model calls charged yet</p> : null}
      <ul className="mt-3 space-y-1 text-[11px]">
        {rows.map((row) => (
          <li key={row.purpose ?? "earlier"} className="flex items-baseline justify-between gap-3">
            <span>{purposeLabel(row.purpose)}</span>
            <span className="text-muted">
              {row.calls.toLocaleString()} {row.calls === 1 ? "call" : "calls"} · {formatCreditsPrecise(row.credits)}
            </span>
          </li>
        ))}
      </ul>
    </article>
  );
}
