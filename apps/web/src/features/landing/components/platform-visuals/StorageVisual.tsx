import { cn } from "@/shared/lib/cn";
import { REDUCED, VisualFrame } from "./parts";

export function StorageVisual() {
  return (
    <VisualFrame className="flex flex-col justify-center gap-2.5">
      <div className="flex items-center gap-2 font-geist-mono text-[10px] text-foreground-secondary">
        <span className="rounded bg-lime/20 px-1.5 py-0.5 text-lime">IMG</span>
        <span>hero-banner.webp</span>
        <span className="ml-auto text-muted">1.8 MB</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-3">
        <div className={cn("h-full origin-left animate-loop-fill rounded-full bg-lime", REDUCED)} />
      </div>
      <div className={cn("w-fit animate-loop-reveal font-geist-mono text-[10px] text-blue", REDUCED)} style={{ animationDelay: "3s" }}>
        cdn.app/hero-banner.webp
      </div>
    </VisualFrame>
  );
}
