import type { Tool } from "@repo/agent-core";
import { EVIDENCE_TOOL_NAMES, EVIDENCE_TOOL_PREFIX, MUTATING_TOOL_NAMES } from "./constants";
import type { EvidenceLog } from "./evidence-log";

export const REPRODUCE_FIRST_MESSAGE =
  "Error: reproduce the failure before editing. Call app_http_request, app_server_logs, a browser_* tool, check_environment or check_database first, then edit based on what you saw.";

function isEvidenceTool(name: string): boolean {
  return EVIDENCE_TOOL_NAMES.has(name) || name.startsWith(EVIDENCE_TOOL_PREFIX);
}

function recording(tool: Tool, log: EvidenceLog): Tool {
  return {
    ...tool,
    async execute(args, ctx) {
      const output = await tool.execute(args, ctx);
      log.record(tool.name, output);
      return output;
    },
  };
}

function gated(tool: Tool, log: EvidenceLog): Tool {
  return {
    ...tool,
    async execute(args, ctx) {
      if (!log.hasEvidence()) return REPRODUCE_FIRST_MESSAGE;
      return tool.execute(args, ctx);
    },
  };
}

export function requireEvidenceFirst(tools: readonly Tool[], log: EvidenceLog, options: { readonly isRequired: boolean }): Tool[] {
  return tools.map((tool) => {
    if (isEvidenceTool(tool.name)) return recording(tool, log);
    if (options.isRequired && MUTATING_TOOL_NAMES.has(tool.name)) return gated(tool, log);
    return tool;
  });
}
