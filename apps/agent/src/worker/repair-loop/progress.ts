import { createHash } from "node:crypto";
import { STRATEGY_LADDER } from "./constants";
import { normalizeDynamic } from "./normalize-dynamic";

export interface AttemptSignals {
  readonly fingerprint: string;
  readonly evidenceDigest: string;
}

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export function findingFingerprint(messages: readonly string[]): string {
  return sha256([...new Set(messages.map(normalizeDynamic))].sort().join("\n"));
}

export function digestObservations(observations: readonly string[]): string {
  return sha256(observations.map((observation) => sha256(normalizeDynamic(observation))).sort().join("\n"));
}

export function isStalled(previous: AttemptSignals | undefined, current: AttemptSignals, attempt: number): boolean {
  if (!previous) return false;
  const isSameFailure = previous.fingerprint === current.fingerprint;
  const isSameEvidence = previous.evidenceDigest === current.evidenceDigest;
  return isSameFailure && isSameEvidence && attempt >= STRATEGY_LADDER.length;
}
