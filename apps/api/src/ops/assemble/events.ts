import type { OpsEventRow } from "@repo/contracts";
import { FAILED_JOB_STATUS, MAX_EVENTS, TERMINAL_JOB_STATUSES } from "../constants";
import { capText, flattenDetails, shortId } from "./text";
import type { LoadedJob, LoadedMessage, LoadedRunEvent } from "../types";

const TERMINAL = new Set<string>(TERMINAL_JOB_STATUSES);

export function buildEventRows(
  jobs: readonly LoadedJob[],
  messages: readonly LoadedMessage[],
  runEvents: readonly LoadedRunEvent[],
): OpsEventRow[] {
  const rows: OpsEventRow[] = [
    ...jobEvents(jobs),
    ...messageEvents(messages),
    ...runEventRows(runEvents),
  ];
  return rows
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .slice(0, MAX_EVENTS);
}

function jobEvents(jobs: readonly LoadedJob[]): OpsEventRow[] {
  return jobs.flatMap((job) => {
    const label = shortId(job.sessionId);
    const queued: OpsEventRow = {
      id: `${job.id}-queued`,
      at: job.createdAt.toISOString(),
      level: "INFO",
      event: "job_queued",
      sessionLabel: label,
      details: `status=${job.status.toLowerCase()}`,
    };
    if (!TERMINAL.has(job.status)) return [queued];
    const failed = job.status === FAILED_JOB_STATUS;
    const ended: OpsEventRow = {
      id: `${job.id}-ended`,
      at: job.updatedAt.toISOString(),
      level: failed ? "ERROR" : "INFO",
      event: `job_${job.status.toLowerCase()}`,
      sessionLabel: label,
      details: capText(job.error ?? ""),
    };
    return [queued, ended];
  });
}

function messageEvents(messages: readonly LoadedMessage[]): OpsEventRow[] {
  return messages.flatMap((message) => {
    const event = eventNameForMessage(message);
    if (!event) return [];
    const toolName =
      message.data && typeof message.data === "object" && "toolName" in message.data
        ? String((message.data as { toolName?: unknown }).toolName ?? "")
        : "";
    return [{
      id: message.id,
      at: message.createdAt.toISOString(),
      level: "INFO" as const,
      event,
      sessionLabel: shortId(message.sessionId),
      details: capText(toolName || flattenDetails(message.data) || message.content),
    }];
  });
}

function eventNameForMessage(message: LoadedMessage): string | null {
  if (message.type === "toolCall") return "tool_call";
  if (message.type === "toolResponse") return "tool_done";
  if (message.role === "assistant" && message.type === "text") return "assistant_reply";
  return null;
}

function runEventRows(runEvents: readonly LoadedRunEvent[]): OpsEventRow[] {
  return runEvents.map((event) => ({
    id: event.id,
    at: event.createdAt.toISOString(),
    level: event.type.toLowerCase().includes("fail") ? "ERROR" as const : "INFO" as const,
    event: event.type,
    sessionLabel: shortId(event.sessionId),
    details: flattenDetails(event.data),
  }));
}
