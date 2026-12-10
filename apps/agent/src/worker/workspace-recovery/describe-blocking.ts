import type { BlockingConflict } from "@repo/tools";

const MAX_LISTED_CONFLICTS = 10;
const MAX_REASON_CHARS = 160;

export function describeBlocking(blocking: readonly BlockingConflict[]): string {
  const listed = blocking.slice(0, MAX_LISTED_CONFLICTS).map((conflict) => `${conflict.path} (${conflict.reason.slice(0, MAX_REASON_CHARS)})`);
  const more = blocking.length > MAX_LISTED_CONFLICTS ? ` (+${blocking.length - MAX_LISTED_CONFLICTS} more)` : "";
  return `interrupted writes could not be reconciled: ${listed.join("; ")}${more}`;
}
