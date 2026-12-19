import { cn } from "@/shared/lib/cn";
import { REDUCED } from "./parts";

const MESSAGES = [["user", "Add a dark mode toggle"], ["agent", "Done. Rebuilt in 2.1s"]] as const;

export function AgentWorkspaceVisual() {
  return (
    <div aria-hidden className="grid min-h-28 w-full flex-1 grid-cols-[1fr_1.3fr] gap-2 rounded-xl border border-border-soft bg-background/60 p-2.5">
      <div className="flex flex-col justify-end gap-2">
        {MESSAGES.map(([role, text], index) => (
          <div
            key={text}
            className={cn(
              "animate-loop-reveal rounded-lg px-2.5 py-1.5 text-[10px] leading-snug",
              role === "user" ? "ml-3 bg-lime/25 text-foreground" : "mr-3 bg-surface-3 text-foreground-secondary",
              REDUCED,
            )}
            style={{ animationDelay: `${index * 1.4}s` }}
          >
            {text}
          </div>
        ))}
      </div>
      <div className="relative overflow-hidden rounded-lg border border-border-soft bg-surface-2 p-2">
        <div className="mb-2 flex gap-1">
          {[0, 1, 2].map((dot) => <span key={dot} className="size-1.5 rounded-full bg-border" />)}
        </div>
        <div className="mb-2 h-3 w-2/3 rounded bg-foreground/50" />
        <div className="space-y-1.5">
          {["w-full", "w-5/6", "w-2/3"].map((width, index) => (
            <div key={width} className={cn("h-2 origin-left animate-loop-fill rounded bg-surface-3", width, REDUCED)} style={{ animationDelay: `${index * 0.5 + 2.4}s` }} />
          ))}
        </div>
        <div className={cn("mt-2.5 h-5 w-16 origin-left animate-loop-fill rounded-md bg-lime", REDUCED)} style={{ animationDelay: "3.6s" }} />
        <span className={cn("absolute top-1.5 right-1.5 rounded-full bg-lime/20 px-1.5 text-[8px] font-bold text-lime animate-loop-reveal", REDUCED)} style={{ animationDelay: "2.2s" }}>
          hot reload
        </span>
      </div>
    </div>
  );
}
