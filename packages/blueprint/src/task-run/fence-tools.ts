import type { Tool } from "@repo/agent-core";
import type { WriteFence } from "@repo/planner";
import { writtenPathFromToolCall } from "../written-path";

const MAX_OWNED_SHOWN = 20;

function ownedList(fence: WriteFence): string {
  if (fence.ownedPrefixes.length === 0) return "no files";
  const shown = fence.ownedPrefixes.slice(0, MAX_OWNED_SHOWN).join(", ");
  const hidden = fence.ownedPrefixes.length - MAX_OWNED_SHOWN;
  return hidden > 0 ? `${shown} (+${hidden} more)` : shown;
}

function argsRecord(args: unknown): Record<string, unknown> {
  return typeof args === "object" && args !== null ? (args as Record<string, unknown>) : {};
}

function refusal(reason: string, fence: WriteFence): string {
  return `${reason}. This task can write only: ${ownedList(fence)}. Another task owns that file; do not write it, finish this task within the files you own.`;
}

function fenced(tool: Tool, fence: WriteFence): Tool {
  return {
    ...tool,
    execute: async (args, context) => {
      const path = writtenPathFromToolCall(tool.name, argsRecord(args));
      const decision = path === undefined ? undefined : fence.check(path);
      if (decision && !decision.allowed) throw new Error(refusal(decision.reason, fence));
      return tool.execute(args, context);
    },
  };
}

export function fenceTools(tools: readonly Tool[], fence: WriteFence): Tool[] {
  return tools.map((tool) => fenced(tool, fence));
}
