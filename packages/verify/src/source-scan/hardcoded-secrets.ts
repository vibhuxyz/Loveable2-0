import type { VerificationError } from "@repo/contracts";

const FALLBACK_CONSTANT = /\b[A-Z][A-Z0-9_]*SECRET_FALLBACK\b/g;
const ENV_LITERAL_FALLBACK = /process\.env\.([A-Z][A-Z0-9_]*(?:SECRET|KEY|TOKEN|PASSWORD))\s*(?:\?\?|\|\|)\s*(["'`])[^"'`\n]+\2/g;
const FIX = "Read the value only from process.env, throw at startup when it is missing, and delete the literal. Loveable2.0 provisions AUTH_SECRET for every environment.";

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split("\n").length;
}

export function findHardcodedSecrets(file: string, text: string): VerificationError[] {
  const constants = [...text.matchAll(FALLBACK_CONSTANT)].map((match) => ({ file, line: lineOf(text, match.index), message: `Hard-coded fallback secret ${match[0]}. ${FIX}` }));
  const literals = [...text.matchAll(ENV_LITERAL_FALLBACK)].map((match) => ({
    file,
    line: lineOf(text, match.index),
    message: `process.env.${match[1] ?? ""} falls back to a hard-coded literal. ${FIX}`,
  }));
  return [...constants, ...literals].sort((left, right) => left.line - right.line);
}
