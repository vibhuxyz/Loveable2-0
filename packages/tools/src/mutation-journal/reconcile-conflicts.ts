import type { ConflictLedger, ConflictedMutation } from "@repo/contracts";

export type FileState = { readonly kind: "absent" } | { readonly kind: "present"; readonly sha256: string } | { readonly kind: "unreadable"; readonly reason: string };

export interface ConflictProbe {
  state(path: string): Promise<FileState>;
  matchesCommitted(path: string): Promise<boolean>;
}

export type ConflictDecision = { readonly kind: "resolved"; readonly sha256: string } | { readonly kind: "blocking"; readonly reason: string };

export interface BlockingConflict {
  readonly path: string;
  readonly reason: string;
}

export interface ConflictReconciliation {
  readonly resolved: readonly string[];
  readonly blocking: readonly BlockingConflict[];
}

const ABSENT_MARKER = "absent";

export function decideConflict(conflict: ConflictedMutation, state: FileState, isCommitted: boolean): ConflictDecision {
  if (state.kind === "unreadable") return { kind: "blocking", reason: state.reason };
  const sha256 = state.kind === "present" ? state.sha256 : ABSENT_MARKER;
  if (sha256 === conflict.postSha256) return { kind: "resolved", sha256 };
  if (isCommitted) return { kind: "resolved", sha256 };
  return { kind: "blocking", reason: "the file differs from both the interrupted write and the committed version" };
}

export async function reconcileConflicts(
  input: { readonly sessionId: string; readonly now: Date },
  ledger: ConflictLedger,
  probe: ConflictProbe,
): Promise<ConflictReconciliation> {
  const conflicts = await ledger.unresolved(input.sessionId);
  const decisions = await Promise.all(
    conflicts.map(async (conflict) => {
      const [state, isCommitted] = await Promise.all([probe.state(conflict.path), probe.matchesCommitted(conflict.path)]);
      return { conflict, decision: decideConflict(conflict, state, isCommitted) };
    }),
  );
  const resolved: string[] = [];
  const blocking: BlockingConflict[] = [];
  for (const { conflict, decision } of decisions) {
    if (decision.kind === "blocking") {
      blocking.push({ path: conflict.path, reason: decision.reason });
      continue;
    }
    await ledger.resolve(conflict.mutationKey, decision.sha256, input.now);
    resolved.push(conflict.path);
  }
  return { resolved: [...new Set(resolved)].sort(), blocking: blocking.sort((a, b) => a.path.localeCompare(b.path)) };
}
