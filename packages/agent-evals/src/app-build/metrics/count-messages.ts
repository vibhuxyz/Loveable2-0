import { z } from "zod";
import { DIAGNOSTIC_TOOLS, TOOL_CALL_TYPE } from "./constants";
import type { MessageCounts, MessageRow } from "./types";

const RepairData = z.object({
  verificationRetry: z.boolean().optional(),
  browserRepair: z.boolean().optional(),
  repairRollback: z.number().optional(),
});

function sortedCounts(counts: ReadonlyMap<string, number>): Record<string, number> {
  return Object.fromEntries([...counts].sort(([left], [right]) => left.localeCompare(right)));
}

export function countMessages(rows: readonly MessageRow[]): MessageCounts {
  const toolNames = rows.filter((row) => row.type === TOOL_CALL_TYPE).map((row) => row.content);
  const repairs = rows.flatMap((row) => {
    const data = row.type === TOOL_CALL_TYPE ? undefined : RepairData.safeParse(row.data);
    return data?.success ? [data.data] : [];
  });
  const diagnostics = new Map<string, number>();
  for (const name of toolNames.filter((tool) => DIAGNOSTIC_TOOLS.has(tool))) diagnostics.set(name, (diagnostics.get(name) ?? 0) + 1);
  return {
    repairAttempts: repairs.filter((data) => data.verificationRetry).length,
    browserRepairAttempts: repairs.filter((data) => data.verificationRetry && data.browserRepair).length,
    rollbacks: repairs.filter((data) => data.repairRollback !== undefined).length,
    toolCalls: toolNames.length,
    diagnosticToolCalls: sortedCounts(diagnostics),
  };
}
