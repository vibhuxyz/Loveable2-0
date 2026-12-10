import type { Tool } from "@repo/agent-core";
import type { AppServer } from "@repo/browser";
import { NoDiagnosticArgsSchema, redactSecrets } from "@repo/contracts";
import { MAX_LOG_CHARS } from "./constants";

export function createAppServerLogsTool(server: AppServer, secrets: readonly string[]): Tool {
  return {
    name: "app_server_logs",
    description: "Read the latest output of the running app server (errors, stack traces, request logs).",
    args: NoDiagnosticArgsSchema,
    executionMode: "parallel",
    async execute() {
      const logs = server.logs();
      if (logs.length === 0) return "The app server has written nothing yet.";
      const tail = logs.length <= MAX_LOG_CHARS ? logs : `(earlier output cut)\n${logs.slice(-MAX_LOG_CHARS)}`;
      return redactSecrets(tail, secrets);
    },
  };
}
