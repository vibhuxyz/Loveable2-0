import type { OpsMetric } from "@repo/contracts";
import { cn } from "@/shared/lib/cn";

export function MetricGrid({ metrics }: { metrics: readonly OpsMetric[] }) {
  return (
    <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {metrics.map((metric) => (
        <article
          key={metric.key}
          className="rounded-xl border border-border bg-background p-4"
        >
          <p className="text-[11px] text-muted">{metric.label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight">{metric.value}</p>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className={cn(
                "rounded px-1.5 py-0.5",
                metric.tone === "ok" && "bg-success/15 text-success",
                metric.tone === "warn" && "bg-danger/15 text-danger",
                metric.tone === "neutral" && "text-muted",
              )}
            >
              {metric.hint}
            </span>
            {metric.targetMs != null ? (
              <span className="text-muted">target &lt; {metric.targetMs} ms</span>
            ) : null}
          </p>
        </article>
      ))}
    </div>
  );
}
