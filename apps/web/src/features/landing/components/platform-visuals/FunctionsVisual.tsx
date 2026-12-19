import { cn } from "@/shared/lib/cn";
import { REDUCED, VisualFrame } from "./parts";

const LINES = [["POST", "/api/orders", "201"], ["GET", "/api/menu", "200"], ["CRON", "daily-report", "ok"], ["HOOK", "razorpay", "200"]] as const;

export function FunctionsVisual() {
  return (
    <VisualFrame className="space-y-1 font-geist-mono text-[10px]">
      {LINES.map(([method, path, status], index) => (
        <div key={path} className={cn("flex animate-loop-reveal gap-2", REDUCED)} style={{ animationDelay: `${index * 0.6}s` }}>
          <span className="w-9 text-lime">{method}</span>
          <span className="flex-1 text-foreground-secondary">{path}</span>
          <span className="text-blue">{status}</span>
        </div>
      ))}
    </VisualFrame>
  );
}
