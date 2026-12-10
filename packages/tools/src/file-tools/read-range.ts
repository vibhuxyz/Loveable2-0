import { EOL_PATTERN } from "./lines";
import { MAX_LINE_BYTES, READ_WINDOW_BYTES } from "./constants";

export interface ReadRange {
  readonly startLine?: number;
  readonly lineCount?: number;
}

function clipLine(line: string): string {
  if (Buffer.byteLength(line, "utf8") <= MAX_LINE_BYTES) return line;
  const clipped = Buffer.from(line, "utf8").subarray(0, MAX_LINE_BYTES).toString("utf8").replace(/�$/, "");
  return `${clipped} [line cut at ${MAX_LINE_BYTES} bytes]`;
}

export function renderLineRange(content: string, range: ReadRange): string {
  const lines = content.split(EOL_PATTERN);
  const total = lines.length;
  const first = Math.min(Math.max(range.startLine ?? 1, 1), total);
  const limit = range.lineCount ?? total;
  const rendered: string[] = [];
  let usedBytes = 0;
  for (let index = first - 1; index < total && rendered.length < limit; index += 1) {
    const row = `${index + 1}\t${clipLine(lines[index] ?? "")}`;
    const rowBytes = Buffer.byteLength(row, "utf8") + 1;
    if (rendered.length > 0 && usedBytes + rowBytes > READ_WINDOW_BYTES) break;
    rendered.push(row);
    usedBytes += rowBytes;
  }
  const last = first + rendered.length - 1;
  const isComplete = first === 1 && last === total;
  if (isComplete) return rendered.join("\n");
  const next = last < total ? `; continue with startLine=${last + 1}` : "";
  return [...rendered, `[lines ${first}–${last} of ${total}${next}]`].join("\n");
}
