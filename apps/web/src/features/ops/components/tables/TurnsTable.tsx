import type { OpsTurnRow } from "@repo/contracts";
import { formatClockTime, formatMs } from "@/shared/lib/formatters";
import { TableShell } from "./TableShell";

const COLUMNS = ["Time", "Session", "Turn", "First reply", "Total"] as const;

export function TurnsTable({ rows }: { rows: readonly OpsTurnRow[] }) {
  return (
    <TableShell
      title="Turns"
      footnote="Latest turns, newest first (milliseconds)"
      columns={COLUMNS}
    >
      {rows.map((row) => (
        <tr key={row.id} className="border-b border-border/80 hover:bg-surface/60">
          <td className="px-2 py-2.5 font-mono text-xs text-muted">{formatClockTime(row.startedAt)}</td>
          <td className="px-2 py-2.5 font-mono text-xs">{row.sessionLabel}</td>
          <td className="px-2 py-2.5 font-mono text-xs">{row.turn}</td>
          <td className="px-2 py-2.5 font-mono text-xs">{formatMs(row.firstReplyMs)}</td>
          <td className="px-2 py-2.5 font-mono text-xs">{formatMs(row.totalMs)}</td>
        </tr>
      ))}
    </TableShell>
  );
}
