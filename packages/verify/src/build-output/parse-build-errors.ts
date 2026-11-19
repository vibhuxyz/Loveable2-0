import type { VerificationError } from "@repo/contracts";
import { MAX_BUILD_ERRORS, MAX_ERROR_MESSAGE_CHARS } from "./constants";
import { stripAnsi } from "./strip-ansi";

const LOCATION_LINE = /^(\.{0,2}\/?[^\s:()]+\.[cm]?[jt]sx?):(\d+)(?::(\d+))?$/;

function isErrorLine(line: string): boolean {
  return line.toLowerCase().includes("error:") || line.includes("ERR!");
}

function clip(message: string): string {
  return message.length > MAX_ERROR_MESSAGE_CHARS ? `${message.slice(0, MAX_ERROR_MESSAGE_CHARS)}…` : message;
}

function locatedError(location: RegExpExecArray, message: string): VerificationError | undefined {
  const [, file, line, col] = location;
  if (!file || !line) return undefined;
  return { file, line: Number(line), col: col ? Number(col) : undefined, message: clip(message) };
}

export function parseBuildErrors(rawOutput: string): VerificationError[] {
  const lines = stripAnsi(rawOutput).split(/\r?\n/).map((line) => line.trim());
  const errors: VerificationError[] = [];
  for (let index = 0; index < lines.length && errors.length < MAX_BUILD_ERRORS; index += 1) {
    const line = lines[index] ?? "";
    const location = LOCATION_LINE.exec(line);
    const following = lines[index + 1] ?? "";
    const located = location && following ? locatedError(location, following) : undefined;
    if (located) {
      errors.push(located);
      index += 1;
    } else if (isErrorLine(line)) {
      errors.push({ message: clip(line) });
    }
  }
  return errors;
}
