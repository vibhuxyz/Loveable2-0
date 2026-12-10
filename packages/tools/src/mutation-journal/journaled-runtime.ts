import { contentSha256, describeVersion, type FileVersion, type Runtime, type WriteIfMatchResult } from "@repo/agent-core";
import type { MutationJournal, StoredMutation } from "@repo/contracts";
import { JournalConflictError, type UnrecoverableMutation } from "./journal-conflict-error";
import { mutationKey, normalizeMutationPath } from "./mutation-key";
import { settleOutcome, type MutationOrigin } from "./settle-outcome";

export interface JournalOptions {
  readonly sessionId: string;
  readonly journal: MutationJournal;
  readonly onUnrecoverable?: (conflict: UnrecoverableMutation) => void;
}

function originOf(existing: StoredMutation | undefined): MutationOrigin {
  if (!existing) return "fresh";
  return existing.status === "pending" ? "pending" : "applied";
}

export class JournaledRuntime implements Runtime {
  constructor(
    private readonly inner: Runtime,
    private readonly options: JournalOptions,
  ) {}

  readFile(path: string): Promise<string> {
    return this.inner.readFile(path);
  }

  writeFile(path: string, content: string): Promise<void> {
    return this.inner.writeFile(path, content);
  }

  listDir(path: string): Promise<string[]> {
    return this.inner.listDir(path);
  }

  exec(argv: string[], opts: { timeoutMs: number; cwd?: string }): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    return this.inner.exec(argv, opts);
  }

  async writeFileIfMatch(path: string, content: string, expected: FileVersion): Promise<WriteIfMatchResult> {
    const { sessionId, journal } = this.options;
    const postSha256 = contentSha256(content);
    const key = mutationKey({ sessionId, path, expected, postSha256 });
    const begun = await journal.begin({ mutationKey: key, sessionId, path: normalizeMutationPath(path), preVersion: describeVersion(expected), postSha256, content });
    const existing = begun.kind === "exists" ? begun.mutation : undefined;
    if (existing?.status === "conflicted") return this.unrecoverable({ path, detail: "the journal already marks this write as conflicted" });
    const attempt = await this.inner.writeFileIfMatch(path, content, expected);
    const decision = settleOutcome(attempt, postSha256, originOf(existing));
    if (decision.status) await journal.settle(key, decision.status);
    if (decision.status === "conflicted") return this.unrecoverable({ path, detail: "the file changed to content that is neither the version before nor after the write" });
    return decision.result;
  }

  private unrecoverable(conflict: UnrecoverableMutation): never {
    this.options.onUnrecoverable?.(conflict);
    throw new JournalConflictError(conflict);
  }
}
