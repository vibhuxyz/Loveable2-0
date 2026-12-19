import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

export function Panel({ children, className }: { readonly children: ReactNode; readonly className?: string }) {
  return <div className={cn("rounded-xl border border-border/50 bg-surface-2/80 p-3", className)}>{children}</div>;
}

export function Nav({ brand, links }: { readonly brand: string; readonly links: readonly string[] }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm font-bold text-current">{brand}</span>
      <div className="flex gap-3 text-[10px] text-muted">
        {links.map((link) => <span key={link}>{link}</span>)}
      </div>
    </div>
  );
}

export function Pill({ children, className }: { readonly children: ReactNode; readonly className?: string }) {
  return <span className={cn("rounded-full bg-current/15 px-2 py-0.5 text-[9px] font-semibold text-current", className)}>{children}</span>;
}
