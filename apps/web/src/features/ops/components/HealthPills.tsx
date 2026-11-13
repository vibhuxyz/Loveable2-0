import type { OpsHealthProbe } from "@repo/contracts";
import { cn } from "@/shared/lib/cn";

const STATUS_CLASS: Record<OpsHealthProbe["status"], string> = {
  ok: "border-success/30 bg-success/10 text-success",
  idle: "border-border bg-surface-2 text-muted",
  unconfigured: "border-warning/30 bg-warning/10 text-warning",
  down: "border-danger/30 bg-danger/10 text-danger",
};

export function HealthPills({ probes }: { probes: readonly OpsHealthProbe[] }) {
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {probes.map((probe) => (
        <span
          key={probe.name}
          className={cn(
            "inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px]",
            STATUS_CLASS[probe.status],
          )}
        >
          {probe.name}: {statusLabel(probe)}
        </span>
      ))}
    </div>
  );
}

function statusLabel(probe: OpsHealthProbe): string {
  const latency = probe.latencyMs == null ? "" : ` (${probe.latencyMs} ms)`;
  if (probe.status === "ok") return `OK - ${probe.detail}${latency}`;
  if (probe.status === "idle") return `idle - ${probe.detail}`;
  if (probe.status === "unconfigured") return `skipped - ${probe.detail}`;
  return `down - ${probe.detail}`;
}
