import type { VerificationError, VerificationResult } from "@repo/contracts";
import { MAX_FALLBACK_BYTES, stripAnsi, tailBytes } from "../build-output";
import { MS_PER_SECOND } from "./constants";
import type { CommandResult } from "./types";

type CheckName = VerificationResult["check"];
type ParseErrors = (output: string) => VerificationError[];

function outputTail(output: string): string {
  return tailBytes(stripAnsi(output).trim(), MAX_FALLBACK_BYTES);
}

function failureErrors(check: CheckName, output: string, parse: ParseErrors): VerificationError[] {
  const parsed = parse(output);
  if (parsed.length > 0) return parsed;
  return [{ message: outputTail(output) || `${check} failed and printed no output` }];
}

function timeoutMessage(check: CheckName, timeoutMs: number, output: string): string {
  const seconds = Math.round(timeoutMs / MS_PER_SECOND);
  const tail = outputTail(output);
  return tail ? `${check} timed out after ${seconds}s. Last output: ${tail}` : `${check} timed out after ${seconds}s`;
}

export function toCheckResult(check: CheckName, result: CommandResult, parse: ParseErrors): VerificationResult {
  switch (result.kind) {
    case "exited":
      return result.exitCode === 0
        ? { ok: true, check, errors: parse(result.output) }
        : { ok: false, check, errors: failureErrors(check, result.output, parse) };
    case "timedOut":
      return { ok: false, check, errors: [{ message: timeoutMessage(check, result.timeoutMs, result.output) }] };
    case "aborted":
      return { ok: false, check, errors: [{ message: `${check} was cancelled` }] };
    default: {
      const unreachable: never = result;
      return unreachable;
    }
  }
}
