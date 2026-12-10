import type { ReactNode } from "react";

const WINDOW_DOTS = ["close", "minimize", "zoom"] as const;

export function BrowserFrame({ address, children }: { address: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-background">
      <div className="flex items-center gap-2.5 border-b border-border-soft bg-surface-2 px-3 py-2">
        <span aria-hidden="true" className="flex gap-1">
          {WINDOW_DOTS.map((dot) => <span key={dot} className="size-2 rounded-full bg-border" />)}
        </span>
        <span className="min-w-0 flex-1 truncate rounded-md bg-surface-3 px-2 py-0.5 font-mono text-[11px] text-muted">
          {address}
        </span>
      </div>
      <div className="max-h-80 overflow-y-auto p-2">{children}</div>
    </div>
  );
}
