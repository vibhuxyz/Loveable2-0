import type { BeginResult, ConflictLedger, ConflictedMutation, MutationJournal, MutationStart, PendingMutation, SettledStatus } from "@repo/contracts";

type Row = MutationStart & { status: "pending" | "resolved" | SettledStatus };

export class MemoryJournal implements MutationJournal, ConflictLedger {
  readonly rows = new Map<string, Row>();

  async begin(start: MutationStart): Promise<BeginResult> {
    const existing = this.rows.get(start.mutationKey);
    if (existing && existing.status !== "abandoned") return { kind: "exists", mutation: existing };
    this.rows.set(start.mutationKey, { ...start, status: "pending" });
    return { kind: "started" };
  }

  async settle(key: string, status: SettledStatus): Promise<void> {
    const row = this.rows.get(key);
    if (row) this.rows.set(key, { ...row, status });
  }

  pending(): PendingMutation[] {
    return [...this.rows.values()].filter((row) => row.status === "pending").map((row) => ({ ...row, status: "pending" as const }));
  }

  addConflict(conflict: ConflictedMutation): void {
    this.rows.set(conflict.mutationKey, { ...conflict, sessionId: "s", preVersion: "absent", content: "", status: "conflicted" });
  }

  async unresolved(sessionId: string): Promise<readonly ConflictedMutation[]> {
    return [...this.rows.values()]
      .filter((row) => row.sessionId === sessionId && row.status === "conflicted")
      .map(({ mutationKey, path, postSha256 }) => ({ mutationKey, path, postSha256 }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  async resolve(mutationKey: string): Promise<void> {
    const row = this.rows.get(mutationKey);
    if (row) this.rows.set(mutationKey, { ...row, status: "resolved" });
  }
}
