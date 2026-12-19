import { cn } from "@/shared/lib/cn";
import type { NetworkEntry } from "../lib/telemetry-protocol";

const HTTP_ERROR_FROM = 400;

function statusLabel(entry: NetworkEntry): string {
  if (entry.failed) return "failed";
  return String(entry.status);
}

function statusClass(entry: NetworkEntry): string {
  return entry.failed || entry.status >= HTTP_ERROR_FROM ? "text-danger" : "text-success";
}

export function NetworkView({ entries }: { entries: readonly NetworkEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="p-6 text-[13px] text-muted">
        No requests yet. fetch and XHR calls made by the Preview tab appear here.
      </p>
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-auto bg-background-deep">
      <table className="w-full table-fixed border-collapse font-mono text-xs">
        <thead className="sticky top-0 bg-surface text-left text-muted">
          <tr>
            <th className="w-16 px-3 py-2 font-medium">Method</th>
            <th className="w-16 px-3 py-2 font-medium">Status</th>
            <th className="px-3 py-2 font-medium">URL</th>
            <th className="w-20 px-3 py-2 text-right font-medium">Time</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.key} className="border-b border-border-soft/50">
              <td className="px-3 py-1.5 text-foreground">{entry.method}</td>
              <td className={cn("px-3 py-1.5", statusClass(entry))}>{statusLabel(entry)}</td>
              <td className="truncate px-3 py-1.5 text-foreground-secondary" title={entry.url}>{entry.url}</td>
              <td className="px-3 py-1.5 text-right text-muted">{entry.durationMs} ms</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
