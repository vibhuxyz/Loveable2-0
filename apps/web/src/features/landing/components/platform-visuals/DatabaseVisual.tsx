import { cn } from "@/shared/lib/cn";
import { REDUCED, VisualFrame } from "./parts";

const ROWS = [["_id", "64f1…a9"], ["name", "Asha"], ["role", "admin"], ["plan", "pro"]] as const;

export function DatabaseVisual() {
  return (
    <VisualFrame className="space-y-1">
      {ROWS.map(([key, value], index) => (
        <div
          key={key}
          className={cn("flex animate-loop-reveal justify-between rounded-md bg-surface-3 px-2 py-0.5 font-geist-mono text-[10px]", REDUCED)}
          style={{ animationDelay: `${index * 0.5}s` }}
        >
          <span className="text-blue">{key}</span>
          <span className="text-foreground-secondary">{value}</span>
        </div>
      ))}
    </VisualFrame>
  );
}
