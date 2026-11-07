import type { ActionRecord } from "@repo/browser";
import { MAX_REPORTED_ACTIONS } from "./constants";

export interface BrowserAgentSummary {
  readonly content: string;
  readonly data: Record<string, unknown>;
}

function line(record: ActionRecord): string {
  const outcome = record.status === "ok" ? "ok" : `FAILED ${record.code ?? ""}`.trim();
  return `${record.seq}. ${record.action} ${record.target} — ${outcome} (${record.durationMs}ms)`;
}

export function describeBrowserAgent(actions: readonly ActionRecord[], isHeaded: boolean): BrowserAgentSummary {
  const failed = actions.filter((record) => record.status === "failed").length;
  const screenshots = actions.flatMap((record) => record.screenshots);
  const listed = actions.slice(-MAX_REPORTED_ACTIONS);
  const hidden = actions.length - listed.length;
  const header = `🌐 Browser agent drove a ${isHeaded ? "visible" : "headless"} browser: ${actions.length} action(s), ${failed} failed, ${screenshots.length} screenshot(s).`;
  const body = [...(hidden > 0 ? [`(${hidden} earlier actions not shown)`] : []), ...listed.map(line)];
  return {
    content: [header, ...body].join("\n"),
    data: { browserAgent: { actions: listed, total: actions.length, failed, screenshots: screenshots.slice(-MAX_REPORTED_ACTIONS), isHeaded } },
  };
}
