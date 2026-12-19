import { createHash } from "node:crypto";

export function envFingerprint(runtimeEnv: Readonly<Record<string, string>>): string {
  const sortedEntries = Object.entries(runtimeEnv).sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  return createHash("sha256").update(JSON.stringify(sortedEntries)).digest("hex");
}
