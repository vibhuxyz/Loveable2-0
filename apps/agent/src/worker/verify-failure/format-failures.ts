import type { VerificationResult } from "@repo/contracts";

export const MAX_ERRORS_PER_CHECK = 20;
export const MAX_ERROR_LINE_CHARS = 500;
export const MAX_FAILURE_TEXT_CHARS = 12_000;

function errorLine(error: VerificationResult["errors"][number]): string {
  const line = `${error.file ?? ""}:${error.line ?? 0}:${error.col ?? 0} ${error.message}`;
  return line.length <= MAX_ERROR_LINE_CHARS ? line : `${line.slice(0, MAX_ERROR_LINE_CHARS - 1)}…`;
}

function checkSection(result: VerificationResult): string[] {
  const shown = result.errors.slice(0, MAX_ERRORS_PER_CHECK).map(errorLine);
  const hidden = result.errors.length - shown.length;
  return [`[${result.check}]`, ...shown, ...(hidden > 0 ? [`(+${hidden} more ${result.check} errors)`] : [])];
}

export function formatFailures(results: readonly VerificationResult[]): string {
  const failing = results.filter((result) => !result.ok);
  if (failing.length === 0) return "";
  const text = failing.flatMap(checkSection).join("\n");
  if (text.length <= MAX_FAILURE_TEXT_CHARS) return text;
  return `${text.slice(0, MAX_FAILURE_TEXT_CHARS)}\n[cut: ${text.length - MAX_FAILURE_TEXT_CHARS} more characters]`;
}
