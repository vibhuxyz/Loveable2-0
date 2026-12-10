import { contentSha256, describeVersion, type FileVersion } from "@repo/agent-core";

export interface MutationIdentity {
  readonly sessionId: string;
  readonly path: string;
  readonly expected: FileVersion;
  readonly postSha256: string;
}

export function normalizeMutationPath(path: string): string {
  return path.replaceAll("\\", "/").replace(/^(?:\.\/)+/, "").replace(/^\/+/, "");
}

export function mutationKey(identity: MutationIdentity): string {
  const parts = [identity.sessionId, normalizeMutationPath(identity.path), describeVersion(identity.expected), identity.postSha256];
  return contentSha256(JSON.stringify(parts));
}
