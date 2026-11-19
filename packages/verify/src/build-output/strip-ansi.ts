const ANSI_COLOR_CODES = /\u001B\[[0-9;]*m/g;

export function stripAnsi(text: string): string {
  return text.replace(ANSI_COLOR_CODES, "");
}
