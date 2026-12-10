import { describe, expect, it } from "bun:test";
import { ABSENT, contentSha256, type Runtime } from "@repo/agent-core";
import { JournalConflictError, JournaledRuntime, decideConflict, mutationKey, reconcileConflicts, recoverPendingMutations, type ConflictProbe, type FileState } from "../src/mutation-journal";
import { MemoryJournal } from "./memory-journal";
import { memoryRuntime } from "./memory-runtime";

function crashingBeforeWrite(inner: Runtime): Runtime {
  return { ...inner, writeFileIfMatch: async () => {
    throw new Error("worker crashed before the write");
  } };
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
    await expect(new JournaledRuntime(crashingAfterWrite(runtime), { sessionId: "s", journal }).writeFileIfMatch("src/a.ts", "base\nadded", expected)).rejects.toThrow("crashed");
    expect(journal.pending()).toHaveLength(1);
    const report = await recoverPendingMutations(runtime, journal, journal.pending());
    expect(report).toEqual({ applied: ["src/a.ts"], conflicted: [] });
    const replay = await new JournaledRuntime(runtime, { sessionId: "s", journal }).writeFileIfMatch("src/a.ts", "base\nadded", expected);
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
    const result = await new JournaledRuntime(runtime, { sessionId: "s", journal }).writeFileIfMatch("src/a.ts", "mine", ABSENT);
    expect(result.kind).toBe("conflict");
    expect([...journal.rows.values()].map((row) => row.status)).toEqual(["abandoned"]);
    expect(files.get("src/a.ts")).toBe("current");
  });

  it("turns a conflicted interrupted write into a JournalConflictError, reports it, and keeps it blocking on retry", async () => {
    const { runtime, files } = memoryRuntime({ "src/a.ts": "base" });
    const journal = new MemoryJournal();
    const expected = { kind: "sha256", sha256: contentSha256("base") } as const;
    const reported: string[] = [];
    await expect(new JournaledRuntime(crashingBeforeWrite(runtime), { sessionId: "s", journal }).writeFileIfMatch("src/a.ts", "mine", expected)).rejects.toThrow("crashed");
    files.set("src/a.ts", "someone else");
    const journaled = new JournaledRuntime(runtime, { sessionId: "s", journal, onUnrecoverable: (conflict) => void reported.push(conflict.path) });
    await expect(journaled.writeFileIfMatch("src/a.ts", "mine", expected)).rejects.toBeInstanceOf(JournalConflictError);
    await expect(journaled.writeFileIfMatch("src/a.ts", "mine", expected)).rejects.toThrow("could not be recovered");
    expect(reported).toEqual(["src/a.ts", "src/a.ts"]);
    expect(files.get("src/a.ts")).toBe("someone else");
    expect([...journal.rows.values()].map((row) => row.status)).toEqual(["conflicted"]);
  });

  it("keeps an ordinary stale read retryable: reread, then the write succeeds", async () => {
    const { runtime, files } = memoryRuntime({ "src/a.ts": "base" });
    const journaled = new JournaledRuntime(runtime, { sessionId: "s", journal: new MemoryJournal() });
    files.set("src/a.ts", "changed by someone");
    const stale = await journaled.writeFileIfMatch("src/a.ts", "mine", { kind: "sha256", sha256: contentSha256("base") });
    expect(stale.kind).toBe("conflict");
    const retried = await journaled.writeFileIfMatch("src/a.ts", "mine", { kind: "sha256", sha256: contentSha256("changed by someone") });
    expect(retried.kind).toBe("written");
    expect(files.get("src/a.ts")).toBe("mine");
  });
});

describe("conflict reconciliation", () => {
  const conflict = { mutationKey: "k", path: "src/a.ts", postSha256: contentSha256("intended") };
  const present = (content: string): FileState => ({ kind: "present", sha256: contentSha256(content) });

  it("resolves only when the file holds the intended write or the committed version", () => {
    expect(decideConflict(conflict, present("intended"), false)).toEqual({ kind: "resolved", sha256: contentSha256("intended") });
    expect(decideConflict(conflict, present("committed"), true)).toEqual({ kind: "resolved", sha256: contentSha256("committed") });
    expect(decideConflict(conflict, { kind: "absent" }, true)).toEqual({ kind: "resolved", sha256: "absent" });
    expect(decideConflict(conflict, present("other"), false).kind).toBe("blocking");
    expect(decideConflict(conflict, { kind: "unreadable", reason: "too large" }, true)).toEqual({ kind: "blocking", reason: "too large" });
  });

  it("marks resolved rows and reports the rest as blocking, sorted", async () => {
    const journal = new MemoryJournal();
    journal.addConflict({ mutationKey: "b", path: "src/b.ts", postSha256: contentSha256("intended") });
    journal.addConflict({ mutationKey: "a", path: "src/a.ts", postSha256: contentSha256("intended") });
    const contents: Record<string, string> = { "src/a.ts": "intended", "src/b.ts": "drifted" };
    const probe: ConflictProbe = { state: async (path) => present(contents[path] ?? ""), matchesCommitted: async () => false };
    const report = await reconcileConflicts({ sessionId: "s", now: new Date("2026-12-10T12:00:00Z") }, journal, probe);
    expect(report).toEqual({ resolved: ["src/a.ts"], blocking: [{ path: "src/b.ts", reason: "the file differs from both the interrupted write and the committed version" }] });
    expect((await journal.unresolved("s")).map((row) => row.path)).toEqual(["src/b.ts"]);
  });
});
