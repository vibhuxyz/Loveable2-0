import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

export const REDUCED = "motion-reduce:animate-none";

export function VisualFrame({ children, className }: { readonly children: ReactNode; readonly className?: string }) {
  return (
    <div aria-hidden className={cn("relative min-h-16 w-full flex-1 overflow-hidden rounded-xl border border-border-soft bg-background/60 p-2", className)}>
      {children}
    </div>
  );
}
