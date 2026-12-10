import { ABSENT, type FileVersion, type FileVersionTracker, type Runtime } from "@repo/agent-core";

export function changedSinceReadMessage(path: string): string {
  return `${path} changed since you last read it, so nothing was written. Read it again, then make your change against the current content.`;
}

async function writeWithoutKnownVersion(runtime: Runtime, path: string, content: string): Promise<string> {
  const first = await runtime.writeFileIfMatch(path, content, ABSENT);
  if (first.kind === "written") return first.sha256;
  const second = await runtime.writeFileIfMatch(path, content, first.current);
  if (second.kind === "written") return second.sha256;
  throw new Error(changedSinceReadMessage(path));
}

export async function writeVersioned(runtime: Runtime, path: string, content: string, versions?: FileVersionTracker): Promise<string> {
  const known = versions?.seen(path);
  const sha256 = known ? await writeExpecting(runtime, { path, content, expected: known }) : await writeWithoutKnownVersion(runtime, path, content);
  versions?.record(path, { kind: "sha256", sha256 });
  return sha256;
}

export async function writeExpecting(runtime: Runtime, write: { path: string; content: string; expected: FileVersion }): Promise<string> {
  const result = await runtime.writeFileIfMatch(write.path, write.content, write.expected);
  if (result.kind === "conflict") throw new Error(changedSinceReadMessage(write.path));
  return result.sha256;
}
