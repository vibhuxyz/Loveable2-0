import type { OpsSessionRow } from "@repo/contracts";
import { formatClockTime } from "@/shared/lib/formatters";
import { StatusChip, TableShell } from "./TableShell";

const COLUMNS = ["Session", "Project", "Status", "Started", "Turns", "Errors"] as const;

export function SessionsTable({ rows }: { rows: readonly OpsSessionRow[] }) {
  return (
    <TableShell
      title="Sessions"
      footnote="Recent sessions. Stale means a job is running with an expired lease."
      columns={COLUMNS}
    >
      {rows.map((row) => (
        <tr key={row.id} className="border-b border-border/80 hover:bg-surface/60">
          <td className="px-2 py-2.5 font-mono text-xs">{row.label}</td>
          <td className="px-2 py-2.5 text-muted">{row.projectName}</td>
          <td className="px-2 py-2.5">
            <StatusChip
              label={row.isStale ? "stale" : row.status}
              tone={row.isStale || row.status === "error" ? "warn" : row.status === "running" ? "ok" : "neutral"}
            />
          </td>
          <td className="px-2 py-2.5 font-mono text-xs text-muted">{formatClockTime(row.startedAt)}</td>
          <td className="px-2 py-2.5 font-mono text-xs">{row.turnCount}</td>
          <td className="px-2 py-2.5 font-mono text-xs">{row.errorCount}</td>
        </tr>
      ))}
    </TableShell>
  );
}
