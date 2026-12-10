import type { FileVersion, Runtime } from "@repo/agent-core";
import type { MutationJournal, PendingMutation } from "@repo/contracts";
import { isJournalConflict } from "./journal-conflict-error";
import { settleOutcome } from "./settle-outcome";

const SHA256_HEX = /^[0-9a-f]{64}$/;

export interface RecoveryReport {
  readonly applied: readonly string[];
  readonly conflicted: readonly string[];
}

function parseVersion(encoded: string): FileVersion | undefined {
  if (encoded === "absent") return { kind: "absent" };
  return SHA256_HEX.test(encoded) ? { kind: "sha256", sha256: encoded } : undefined;
}

async function recoverOne(runtime: Runtime, journal: MutationJournal, pending: PendingMutation): Promise<"applied" | "conflicted"> {
  const expected = parseVersion(pending.preVersion);
  if (!expected) {
    await journal.settle(pending.mutationKey, "conflicted");
    return "conflicted";
  }
  const attempt = await runtime.writeFileIfMatch(pending.path, pending.content, expected).catch((error: unknown) => {
    if (isJournalConflict(error)) return undefined;
    throw error;
  });
  if (!attempt) return "conflicted";
  const decision = settleOutcome(attempt, pending.postSha256, "pending");
  const status = decision.status ?? "conflicted";
  await journal.settle(pending.mutationKey, status);
  return status === "applied" ? "applied" : "conflicted";
}

export async function recoverPendingMutations(runtime: Runtime, journal: MutationJournal, pending: readonly PendingMutation[]): Promise<RecoveryReport> {
  const applied: string[] = [];
  const conflicted: string[] = [];
  for (const mutation of pending) {
    const outcome = await recoverOne(runtime, journal, mutation);
    (outcome === "applied" ? applied : conflicted).push(mutation.path);
  }
  return { applied, conflicted };
}
