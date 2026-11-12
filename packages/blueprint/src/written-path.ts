import { APP_CONFIG_PATH } from "@repo/modules";

const PATH_ARG_TOOLS: ReadonlySet<string> = new Set(["write_file", "edit_file"]);
const EJECT_TOOL = "eject";
const UPDATE_CONFIG_TOOL = "update_config";

export function writtenPathFromToolCall(toolName: string, args: Record<string, unknown>): string | undefined {
  if (toolName === EJECT_TOOL) return APP_CONFIG_PATH;
  if (toolName === UPDATE_CONFIG_TOOL) return typeof args.file === "string" ? args.file : undefined;
  if (PATH_ARG_TOOLS.has(toolName)) return typeof args.path === "string" ? args.path : undefined;
  return undefined;
}
