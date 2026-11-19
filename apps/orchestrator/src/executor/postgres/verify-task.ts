import type { VerificationError, VerificationResult } from "@repo/contracts";
import type { VerifyOutcome } from "../types";

const MAX_ERRORS_SHOWN = 5;
export const MAX_VERIFY_ERROR_BYTES = 4_000;
const CUT_MARKER = " …(cut)";
const REPLACEMENT_CHARACTER = /�$/;

function locationOf(error: VerificationError): string {
  if (!error.file) return "";
  const line = error.line === undefined ? "" : `:${error.line}`;
  const col = error.line !== undefined && error.col !== undefined ? `:${error.col}` : "";
  return `${error.file}${line}${col} `;
}

function limitBytes(text: string, maxBytes: number): string {
  const bytes = Buffer.from(text, "utf8");
  if (bytes.length <= maxBytes) return text;
  const head = new TextDecoder().decode(bytes.subarray(0, maxBytes - Buffer.byteLength(CUT_MARKER, "utf8")));
  return `${head.replace(REPLACEMENT_CHARACTER, "")}${CUT_MARKER}`;
}

export function toVerifyOutcome(results: readonly VerificationResult[]): VerifyOutcome {
  if (results.length === 0) return { ok: false, error: "Verification produced no results" };
  const failed = results.find((result) => !result.ok);
  if (!failed) return { ok: true };
  const messages = failed.errors.slice(0, MAX_ERRORS_SHOWN).map((error) => `${locationOf(error)}${error.message}`);
  const hidden = failed.errors.length - MAX_ERRORS_SHOWN;
  const suffix = hidden > 0 ? ` (+${hidden} more)` : "";
  return { ok: false, error: limitBytes(`${failed.check} failed: ${messages.join("; ")}${suffix}`, MAX_VERIFY_ERROR_BYTES) };
}
