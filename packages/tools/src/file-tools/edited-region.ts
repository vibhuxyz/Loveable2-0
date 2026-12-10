import { EDIT_CONTEXT_LINES, MAX_EDIT_REGION_LINES } from "./constants";
import { EOL_PATTERN, lineNumberAt } from "./lines";
import { renderLineRange } from "./read-range";

export function editedRegion(updated: string, offset: number, newString: string): string {
  const firstChanged = lineNumberAt(updated, offset);
  const changedLines = newString.split(EOL_PATTERN).length;
  const startLine = Math.max(1, firstChanged - EDIT_CONTEXT_LINES);
  const lineCount = Math.min(changedLines + 2 * EDIT_CONTEXT_LINES, MAX_EDIT_REGION_LINES);
  return renderLineRange(updated, { startLine, lineCount });
}
