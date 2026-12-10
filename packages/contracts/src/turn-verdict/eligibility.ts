import type { CommitVerdictKind, StoredVerdictKind, TurnVerdict } from "./types";

export function canMerge(verdict: TurnVerdict): boolean {
  return verdict.kind === "verified" || verdict.kind === "unchecked";
}

export function canPublish(kind: CommitVerdictKind): boolean {
  return kind === "verified";
}

export function canPublishWithAcknowledgement(kind: CommitVerdictKind): boolean {
  return kind === "unchecked" || kind === "unknown" || kind === "legacy";
}

export function storedVerdictKind(verdict: TurnVerdict): StoredVerdictKind {
  return verdict.kind;
}

export function verdictReason(verdict: TurnVerdict): string | null {
  switch (verdict.kind) {
    case "verified":
    case "unchecked":
      return null;
    case "failed":
      return verdict.reasons.join("; ");
    case "blocked":
      return verdict.detail ? `${verdict.reason}: ${verdict.detail}` : verdict.reason;
    default: {
      const unreachable: never = verdict;
      return unreachable;
    }
  }
}
