export interface OwnerIds {
  readonly projectId: string;
  readonly sessionId: string;
  readonly runId: string;
  readonly blueprintId: string;
  readonly approvalId: string;
  readonly assetRequestId: string;
  readonly agentQuestionId: string;
  readonly integrationRequestId: string;
  readonly slotId: string;
  readonly taskId: string;
  readonly attachmentId: string;
  readonly integrationProvider: string;
  readonly screenshotFileName: string;
}

const PROJECT_SEGMENTS: ReadonlySet<string> = new Set(["project", "projects", "files"]);
const SESSION_SEGMENTS: ReadonlySet<string> = new Set(["session", "sessions", "conversations", "conversation", "approvals", "stream"]);
const ENVIRONMENT_NAME = "development";
const COLLECTION_NAME = "items";
const DEPLOYMENT_PLACEHOLDER = "dpl_not_seedable_remote_vercel_id";
const HOSTNAME_PLACEHOLDER = "shop.example.com";

function resolveParameter(name: string, previousSegment: string, ids: OwnerIds): string | undefined {
  const secondary: Readonly<Record<string, string>> = {
    slotId: ids.slotId,
    taskId: ids.taskId,
    attachmentId: ids.attachmentId,
    provider: ids.integrationProvider,
    fileName: ids.screenshotFileName,
    environment: ENVIRONMENT_NAME,
    name: COLLECTION_NAME,
    deploymentId: DEPLOYMENT_PLACEHOLDER,
    hostname: HOSTNAME_PLACEHOLDER,
  };
  const secondaryValue = secondary[name];
  if (secondaryValue !== undefined) return secondaryValue;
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
