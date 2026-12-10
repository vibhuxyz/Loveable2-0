import { describe, expect, it } from "bun:test";
import { ABSENT, contentSha256, type Runtime } from "@repo/agent-core";
import type { BeginResult, MutationJournal, MutationStart, PendingMutation, SettledStatus } from "@repo/contracts";
import { JournaledRuntime, mutationKey, recoverPendingMutations } from "../src/mutation-journal";
import { memoryRuntime } from "./memory-runtime";

class MemoryJournal implements MutationJournal {
  readonly rows = new Map<string, MutationStart & { status: "pending" | SettledStatus }>();

  async begin(start: MutationStart): Promise<BeginResult> {
    const existing = this.rows.get(start.mutationKey);
    if (existing && existing.status !== "abandoned" && existing.status !== "conflicted") return { kind: "exists", mutation: existing };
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
}

function crashingAfterWrite(inner: Runtime): Runtime {
  return { ...inner, writeFileIfMatch: async (path, content, expected) => {
    await inner.writeFileIfMatch(path, content, expected);
    throw new Error("worker crashed before the journal was finalized");
  } };
}

describe("mutation journal", () => {
  it("keeps the same key for the same mutation across retries", () => {
    const identity = { sessionId: "s", path: "./src/a.ts", expected: ABSENT, postSha256: contentSha256("x") };
    expect(mutationKey(identity)).toBe(mutationKey({ ...identity, path: "src/a.ts" }));
    expect(mutationKey(identity)).not.toBe(mutationKey({ ...identity, sessionId: "other" }));
  });

  it("finalizes a write that landed before the worker crashed, without applying it twice", async () => {
    const { runtime, files } = memoryRuntime({ "src/a.ts": "base" });
    const journal = new MemoryJournal();
    const expected = { kind: "sha256", sha256: contentSha256("base") } as const;
    await expect(new JournaledRuntime(crashingAfterWrite(runtime), "s", journal).writeFileIfMatch("src/a.ts", "base\nadded", expected)).rejects.toThrow("crashed");
    expect(journal.pending()).toHaveLength(1);
    const report = await recoverPendingMutations(runtime, journal, journal.pending());
    expect(report).toEqual({ applied: ["src/a.ts"], conflicted: [] });
    const replay = await new JournaledRuntime(runtime, "s", journal).writeFileIfMatch("src/a.ts", "base\nadded", expected);
    expect(replay.kind).toBe("written");
    expect(files.get("src/a.ts")).toBe("base\nadded");
  });

  it("applies a pending write that never reached the file, and marks a diverged file conflicted", async () => {
    const { runtime, files } = memoryRuntime({ "src/a.ts": "base", "src/b.ts": "base" });
    const journal = new MemoryJournal();
    const expected = { kind: "sha256", sha256: contentSha256("base") } as const;
    for (const path of ["src/a.ts", "src/b.ts"]) {
      await journal.begin({ mutationKey: path, sessionId: "s", path, preVersion: expected.sha256, postSha256: contentSha256("new"), content: "new" });
    }
    files.set("src/b.ts", "someone else");
    expect(await recoverPendingMutations(runtime, journal, journal.pending())).toEqual({ applied: ["src/a.ts"], conflicted: ["src/b.ts"] });
    expect(files.get("src/a.ts")).toBe("new");
    expect(files.get("src/b.ts")).toBe("someone else");
  });

  it("marks a plain version conflict abandoned and leaves the file alone", async () => {
    const { runtime, files } = memoryRuntime({ "src/a.ts": "current" });
    const journal = new MemoryJournal();
    const result = await new JournaledRuntime(runtime, "s", journal).writeFileIfMatch("src/a.ts", "mine", ABSENT);
    expect(result.kind).toBe("conflict");
    expect([...journal.rows.values()].map((row) => row.status)).toEqual(["abandoned"]);
    expect(files.get("src/a.ts")).toBe("current");
  });
});
