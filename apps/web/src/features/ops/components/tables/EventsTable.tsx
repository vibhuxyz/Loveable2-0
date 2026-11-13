import type { OpsEventRow } from "@repo/contracts";
import { formatClockTime } from "@/shared/lib/formatters";
import { TableShell } from "./TableShell";

const COLUMNS = ["Time", "Level", "Event", "Session", "Details"] as const;

export function EventsTable({ rows }: { rows: readonly OpsEventRow[] }) {
  return (
    <TableShell title="Events" footnote="Newest first" columns={COLUMNS}>
      {rows.map((row) => (
        <tr key={row.id} className="border-b border-border/80 hover:bg-surface/60">
          <td className="px-2 py-2.5 font-mono text-xs text-muted">{formatClockTime(row.at)}</td>
          <td className="px-2 py-2.5 font-mono text-[11px] text-muted">{row.level}</td>
          <td className="px-2 py-2.5 font-mono text-xs">{row.event}</td>
          <td className="px-2 py-2.5 font-mono text-xs">{row.sessionLabel}</td>
          <td className="max-w-xl truncate px-2 py-2.5 text-xs text-muted" title={row.details}>
            {row.details}
          </td>
        </tr>
      ))}
    </TableShell>
  );
}
