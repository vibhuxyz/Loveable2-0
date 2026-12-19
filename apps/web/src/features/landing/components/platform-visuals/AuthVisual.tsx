import { cn } from "@/shared/lib/cn";
import { REDUCED, VisualFrame } from "./parts";

export function AuthVisual() {
  return (
    <VisualFrame className="flex items-center gap-4">
      <div className="flex-1 space-y-2">
        {["0s", "1.2s"].map((delay) => (
          <div key={delay} className="h-4 overflow-hidden rounded-md bg-surface-3">
            <div className={cn("h-full origin-left animate-loop-fill rounded-md bg-lime/60", REDUCED)} style={{ animationDelay: delay }} />
          </div>
        ))}
        <div className={cn("h-5 w-16 origin-left animate-loop-fill rounded-md bg-lime", REDUCED)} style={{ animationDelay: "2.4s" }} />
      </div>
      <div className={cn("grid size-12 animate-loop-pop place-items-center rounded-full bg-lime text-lg font-bold text-black", REDUCED)}>✓</div>
    </VisualFrame>
  );
}
