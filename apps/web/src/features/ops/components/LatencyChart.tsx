import { useState } from "react";
import type { OpsBar } from "@repo/contracts";
import { chartScaleMs, chartTicks } from "../lib";

export function LatencyChart({ bars }: { bars: readonly OpsBar[] }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const maxMs = Math.max(0, ...bars.map((bar) => bar.totalMs ?? 0));
  const scaleMs = chartScaleMs(maxMs || 1_000);
  const ticks = [...chartTicks(scaleMs)].reverse();
  const active = bars.find((bar) => bar.id === activeId);

  return (
    <section className="mt-8">
      <h2 className="text-sm font-medium">Latency per turn (stacked, oldest to newest)</h2>
      <div className="relative mt-3 flex h-52 gap-3">
        <div className="flex w-12 flex-col justify-between text-right font-mono text-[10px] text-muted">
          {ticks.map((tick) => (
            <span key={tick}>{tick} ms</span>
          ))}
        </div>
        <div className="relative flex min-w-0 flex-1 items-end gap-1 border-b border-border">
          {bars.map((bar) => (
            <BarColumn
              key={bar.id}
              bar={bar}
              scaleMs={scaleMs}
              isActive={activeId === bar.id}
              onEnter={() => setActiveId(bar.id)}
              onLeave={() => setActiveId(null)}
            />
          ))}
          {bars.length === 0 ? (
            <p className="absolute inset-0 grid place-items-center text-xs text-muted">No turns yet</p>
          ) : null}
          {active ? <BarTooltip bar={active} /> : null}
        </div>
      </div>
      <div className="mt-3 flex justify-center gap-4 text-[11px] text-muted">
        <LegendDot className="bg-muted" label="First reply" />
        <LegendDot className="bg-foreground" label="Remainder" />
      </div>
    </section>
  );
}

function BarColumn({
  bar,
  scaleMs,
  isActive,
  onEnter,
  onLeave,
}: {
  bar: OpsBar;
  scaleMs: number;
  isActive: boolean;
  onEnter: () => void;
  onLeave: () => void;
}) {
  const total = bar.totalMs ?? 0;
  const first = bar.firstReplyMs ?? 0;
  const rest = bar.remainderMs ?? Math.max(0, total - first);
  const heightPct = Math.min(100, (total / scaleMs) * 100);
  const firstPct = total === 0 ? 0 : (first / total) * 100;
  const restPct = total === 0 ? 0 : (rest / total) * 100;
  return (
    <button
      type="button"
      className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onFocus={onEnter}
      onBlur={onLeave}
      aria-label={`${bar.label} ${Math.round(total)} ms`}
    >
      <div
        className={`flex w-full flex-col justify-end overflow-hidden rounded-sm ${isActive ? "opacity-100" : "opacity-80"}`}
        style={{ height: `${heightPct}%` }}
      >
        <span className="w-full bg-foreground" style={{ height: `${restPct}%` }} />
        <span className="w-full bg-muted" style={{ height: `${firstPct}%` }} />
      </div>
      <span className="mt-1 max-w-full truncate font-mono text-[9px] text-muted">{bar.label}</span>
    </button>
  );
}

function BarTooltip({ bar }: { bar: OpsBar }) {
  return (
    <div className="pointer-events-none absolute right-2 top-2 rounded-md border border-border bg-surface px-3 py-2 text-[11px] shadow-xs">
      <p className="font-mono text-foreground">{bar.label}</p>
      <p className="mt-1 text-muted">First reply {bar.firstReplyMs ?? "—"}</p>
      <p className="text-muted">Remainder {bar.remainderMs ?? "—"}</p>
      <p className="text-foreground">Total {bar.totalMs ?? "—"}</p>
    </div>
  );
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`size-2 rounded-sm ${className}`} />
      {label}
    </span>
  );
}
