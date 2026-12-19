import { cn } from "@/shared/lib/cn";
import { REDUCED, VisualFrame } from "./parts";

export function RealtimeVisual() {
  return (
    <VisualFrame className="flex h-20 flex-none items-center justify-between px-6">
      <div className="relative grid size-9 place-items-center rounded-full bg-lime text-xs font-bold text-black">
        A
        <span className={cn("absolute inset-0 animate-loop-ping rounded-full border border-lime", REDUCED)} />
      </div>
      <div className="relative mx-3 h-px flex-1 bg-border">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className={cn("absolute -top-1 left-0 size-2 animate-loop-travel rounded-full bg-lime [--travel:calc(100%-0.5rem)]", REDUCED)}
            style={{ animationDelay: `${index}s` }}
          />
        ))}
      </div>
      <div className="relative grid size-9 place-items-center rounded-full bg-blue text-xs font-bold text-black">
        B
        <span className={cn("absolute inset-0 animate-loop-ping rounded-full border border-blue [animation-delay:1.2s]", REDUCED)} />
      </div>
    </VisualFrame>
  );
}
