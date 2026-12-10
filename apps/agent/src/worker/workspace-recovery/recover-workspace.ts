import { sweepAtomicTemps, type SweepResult } from "@repo/contracts/files";
import { beginMutation, pendingMutations, purgeExpiredMutations, resolveConflict, settleMutation, unresolvedConflicts } from "@repo/db";
import { hostConflictProbe, reconcileConflicts, recoverPendingMutations, type ConflictReconciliation, type RecoveryReport, type UnrecoverableMutation } from "@repo/tools";
import type { HostMirrorRuntime } from "../host-mirror-runtime";
import { recordViolation, type ReconcileResult } from "../workspace-revision";
import { describeBlocking } from "./describe-blocking";

export const MUTATION_JOURNAL = { begin: beginMutation, settle: settleMutation };
const CONFLICT_LEDGER = { unresolved: unresolvedConflicts, resolve: resolveConflict };
const NOTHING_RECOVERED: RecoveryReport = { applied: [], conflicted: [] };

export interface WorkspaceRecovery {
  readonly swept: SweepResult;
  readonly recovered: RecoveryReport;
  readonly flushed: ReconcileResult["kind"] | "not-needed";
  readonly conflicts: ConflictReconciliation;
}

export function blockOnUnrecoverable(worktreeDir: string): (conflict: UnrecoverableMutation) => void {
  return (conflict) => recordViolation(worktreeDir, { reason: "workspace-out-of-sync", detail: `an interrupted write to ${conflict.path} could not be recovered` });
}

export async function recoverWorkspace(input: {
  readonly runtime: HostMirrorRuntime;
  readonly sessionId: string;
  readonly worktreeDir: string;
  readonly isRetry: boolean;
  readonly now: Date;
}): Promise<WorkspaceRecovery> {
  const { runtime, sessionId, worktreeDir, now } = input;
  const swept = await runtime.exclusive(() => sweepAtomicTemps(worktreeDir, now));
  const [pending] = await Promise.all([pendingMutations(sessionId), purgeExpiredMutations(now)]);
  const recovered = pending.length > 0 ? await recoverPendingMutations(runtime, MUTATION_JOURNAL, pending) : NOTHING_RECOVERED;
  const flushed = input.isRetry ? (await runtime.flush()).kind : "not-needed";
  const conflicts = await reconcileConflicts({ sessionId, now }, CONFLICT_LEDGER, await hostConflictProbe(worktreeDir));
  if (conflicts.blocking.length > 0) recordViolation(worktreeDir, { reason: "workspace-out-of-sync", detail: describeBlocking(conflicts.blocking) });
  return { swept, recovered, flushed, conflicts };
}

export function recoveryLogFields(recovery: WorkspaceRecovery): Record<string, unknown> {
  return {
    sweptTemps: recovery.swept.removed.length,
    keptTemps: recovery.swept.skipped.length,
    recovered: recovery.recovered,
    flushed: recovery.flushed,
    resolvedConflicts: recovery.conflicts.resolved,
    blockingConflicts: recovery.conflicts.blocking.map((conflict) => conflict.path),
  };
}
