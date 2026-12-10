import type { Tool } from "@repo/agent-core";
import { NoDiagnosticArgsSchema } from "@repo/contracts";
import { ProjectDatabaseError, probeDevelopmentDatabase, type DatabaseProbe } from "@repo/db";

function describeProbe(probe: DatabaseProbe): string {
  if (probe.kind === "unreachable") return `The development database is unreachable: ${probe.message}`;
  const collections = probe.collections.map((collection) => `- ${collection.name}: ${collection.count}`);
  const hidden = probe.hiddenCollections > 0 ? [`(+${probe.hiddenCollections} more collections)`] : [];
  return [`Development database reachable (${probe.latencyMs}ms). Write/read/delete probe: ${probe.writeProbe}.`, "Collections:", ...(collections.length > 0 ? collections : ["(none)"]), ...hidden].join("\n");
}

export function createCheckDatabaseTool(projectId: string): Tool {
  return {
    name: "check_database",
    description: "Check the app's development database: ping, collection names with document counts, and a write/read/delete probe in a scratch collection.",
    args: NoDiagnosticArgsSchema,
    executionMode: "sequential",
    async execute() {
      try {
        return describeProbe(await probeDevelopmentDatabase(projectId, new Date()));
      } catch (error) {
        if (error instanceof ProjectDatabaseError) return `No development database is available: ${error.message}`;
        throw error;
      }
    },
  };
}
