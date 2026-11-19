import type { VerificationError } from "@repo/contracts";
import { EMPTY_BUILD_OUTPUT_MESSAGE, MAX_FALLBACK_BYTES } from "./constants";
import { parseBuildErrors } from "./parse-build-errors";
import { stripAnsi } from "./strip-ansi";
import { tailBytes } from "./tail-bytes";

export function buildFailureErrors(output: string): VerificationError[] {
  const parsed = parseBuildErrors(output);
  if (parsed.length > 0) return parsed;
  const tail = tailBytes(stripAnsi(output).trim(), MAX_FALLBACK_BYTES);
  return [{ message: tail || EMPTY_BUILD_OUTPUT_MESSAGE }];
}
