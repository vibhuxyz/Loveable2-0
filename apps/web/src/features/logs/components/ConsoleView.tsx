import { cn } from "@/shared/lib/cn";
import type { ConsoleEntry } from "../lib/telemetry-protocol";

const LEVEL_CLASS: Record<ConsoleEntry["level"], string> = {
  log: "text-foreground-secondary",
  debug: "text-muted",
  info: "text-info",
  warn: "text-warning",
  error: "text-danger",
};

const clock = new Intl.DateTimeFormat("en-GB", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });

export function ConsoleView({ entries }: { entries: readonly ConsoleEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="p-6 text-[13px] text-muted">
        Nothing logged yet. Browser console output from the Preview tab appears here.
      </p>
    );
  }
  return (
    <div role="log" aria-label="Browser console" className="min-h-0 flex-1 overflow-auto bg-background-deep p-3 font-mono text-xs">
      {entries.map((entry) => (
        <div key={entry.key} className={cn("flex gap-2 border-b border-border-soft/50 py-1", LEVEL_CLASS[entry.level])}>
          <span className="shrink-0 text-muted select-none">{clock.format(entry.at)}</span>
          <span className="w-10 shrink-0 uppercase">{entry.level}</span>
          <span className="break-all whitespace-pre-wrap">{entry.text}</span>
        </div>
      ))}
    </div>
  );
}
