import { contentSha256, describeVersion, type FileVersion, type Runtime, type WriteIfMatchResult } from "@repo/agent-core";
import type { MutationJournal } from "@repo/contracts";
import { mutationKey, normalizeMutationPath } from "./mutation-key";
import { settleOutcome, type MutationOrigin } from "./settle-outcome";

export class JournaledRuntime implements Runtime {
  constructor(
    private readonly inner: Runtime,
    private readonly sessionId: string,
    private readonly journal: MutationJournal,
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
    const postSha256 = contentSha256(content);
    const key = mutationKey({ sessionId: this.sessionId, path, expected, postSha256 });
    const begun = await this.journal.begin({
      mutationKey: key,
      sessionId: this.sessionId,
      path: normalizeMutationPath(path),
      preVersion: describeVersion(expected),
      postSha256,
      content,
    });
    const origin: MutationOrigin = begun.kind === "started" ? "fresh" : begun.mutation.status === "pending" ? "pending" : "applied";
    const attempt = await this.inner.writeFileIfMatch(path, content, expected);
    const decision = settleOutcome(attempt, postSha256, origin);
    if (decision.status) await this.journal.settle(key, decision.status);
    return decision.result;
  }
}
