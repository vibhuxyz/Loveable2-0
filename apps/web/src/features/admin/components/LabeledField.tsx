import type { ReactNode } from "react";

export const INPUT_CLASS =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-lime/60";

export function LabeledField({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-foreground-secondary">{label}</span>
      {children}
    </label>
  );
}
