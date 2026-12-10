export const EOL_PATTERN = /\r?\n/;

export function lineNumberAt(content: string, offset: number): number {
  return content.slice(0, offset).split(EOL_PATTERN).length;
}
