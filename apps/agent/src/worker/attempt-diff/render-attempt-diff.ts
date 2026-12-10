export const MAX_RETRY_DIFF_BYTES = 6_000;
export const MAX_NEW_FILES_LISTED = 20;

export interface AttemptChanges {
  readonly stat: string;
  readonly diff: string;
  readonly newFiles: readonly string[];
}

function cutToBytes(text: string, maxBytes: number): { text: string; cutBytes: number } {
  const size = Buffer.byteLength(text, "utf8");
  if (size <= maxBytes) return { text, cutBytes: 0 };
  const kept = Buffer.from(text, "utf8").subarray(0, maxBytes).toString("utf8").replace(/�$/, "");
  return { text: kept, cutBytes: size - Buffer.byteLength(kept, "utf8") };
}

function newFilesSection(newFiles: readonly string[]): string[] {
  if (newFiles.length === 0) return [];
  const sorted = [...newFiles].sort();
  const listed = sorted.slice(0, MAX_NEW_FILES_LISTED).map((path) => `- ${path}`);
  const more = sorted.length > MAX_NEW_FILES_LISTED ? [`(+${sorted.length - MAX_NEW_FILES_LISTED} more)`] : [];
  return ["New files:", ...listed, ...more];
}

export function renderAttemptDiff(changes: AttemptChanges): string {
  if (changes.stat.length === 0 && changes.newFiles.length === 0) return "";
  const diff = cutToBytes(changes.diff, MAX_RETRY_DIFF_BYTES);
  const cutNote = diff.cutBytes > 0 ? [`[diff cut: ${diff.cutBytes} more bytes not shown]`] : [];
  return [
    "What your earlier attempts in this turn changed (do not redo these edits; fix forward from here):",
    changes.stat,
    ...newFilesSection(changes.newFiles),
    "```diff",
    diff.text,
    ...cutNote,
    "```",
  ].join("\n");
}
