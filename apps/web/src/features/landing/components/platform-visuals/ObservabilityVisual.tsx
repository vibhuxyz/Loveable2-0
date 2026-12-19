import { cn } from "@/shared/lib/cn";
import { REDUCED, VisualFrame } from "./parts";

export function ObservabilityVisual() {
  return (
    <VisualFrame className="h-20 flex-none">
      <svg viewBox="0 0 120 40" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path
          d="M0,30 L15,26 L30,29 L45,18 L60,22 L75,10 L90,16 L105,6 L120,12"
          fill="none"
          stroke="var(--color-lime)"
          strokeWidth="1.5"
          pathLength={1}
          strokeDasharray={1}
          className={cn("animate-loop-draw", REDUCED)}
        />
      </svg>
      <span className={cn("absolute top-3 right-4 size-2 animate-loop-ping rounded-full bg-danger", REDUCED)} />
      <span className="absolute top-3 right-4 size-2 rounded-full bg-danger" />
    </VisualFrame>
  );
}
