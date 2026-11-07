export interface OwnerIds {
  readonly projectId: string;
  readonly sessionId: string;
  readonly runId: string;
  readonly blueprintId: string;
  readonly approvalId: string;
  readonly assetRequestId: string;
  readonly agentQuestionId: string;
  readonly integrationRequestId: string;
}

const PROJECT_SEGMENTS: ReadonlySet<string> = new Set(["project", "projects", "files"]);
const SESSION_SEGMENTS: ReadonlySet<string> = new Set(["session", "sessions", "conversations", "conversation", "approvals", "stream"]);
const SECONDARY_PARAMETERS: ReadonlySet<string> = new Set(["slotId", "taskId", "deploymentId", "fileName", "attachmentId", "provider", "environment", "name"]);
const SECONDARY_PLACEHOLDER = "secondary-id";

function resolveParameter(name: string, previousSegment: string, ids: OwnerIds): string | undefined {
  if (SECONDARY_PARAMETERS.has(name)) return SECONDARY_PLACEHOLDER;
  if (name === "projectId" || PROJECT_SEGMENTS.has(previousSegment)) return ids.projectId;
  if (name === "sessionId" || SESSION_SEGMENTS.has(previousSegment)) return ids.sessionId;
  const byPreviousSegment: Readonly<Record<string, string>> = {
    runs: ids.runId,
    blueprints: ids.blueprintId,
    approval: ids.approvalId,
    "asset-requests": ids.assetRequestId,
    "agent-questions": ids.agentQuestionId,
    "integration-requests": ids.integrationRequestId,
  };
  if (name === "runId") return ids.runId;
  if (name === "blueprintId") return ids.blueprintId;
  return byPreviousSegment[previousSegment];
}

export type ResolvedPath = { readonly kind: "resolved"; readonly path: string } | { readonly kind: "unmapped"; readonly parameter: string };

export function resolvePath(template: string, ids: OwnerIds): ResolvedPath {
  const segments = template.split("/");
  const resolved: string[] = [];
  for (const [index, segment] of segments.entries()) {
    if (!segment.startsWith(":")) {
      resolved.push(segment);
      continue;
    }
    const value = resolveParameter(segment.slice(1), segments[index - 1] ?? "", ids);
    if (value === undefined) return { kind: "unmapped", parameter: `${template} -> ${segment}` };
    resolved.push(value);
  }
  return { kind: "resolved", path: resolved.join("/") };
}
