export const DIAGNOSTIC_TOOLS: ReadonlySet<string> = new Set([
  "app_http_request",
  "app_server_logs",
  "browser_console",
  "browser_network",
  "check_database",
  "check_environment",
]);
export const MAX_METRIC_MESSAGES = 20_000;
export const TOOL_CALL_TYPE = "toolCall";
export const TEXT_TYPE = "text";
