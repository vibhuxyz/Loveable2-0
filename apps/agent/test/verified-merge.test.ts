import { afterEach, describe, expect, it } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { $ } from "bun";
import type { TurnVerdict } from "@repo/contracts";
import type { MergeIntent, MergedCommit } from "@repo/db";
import { revParse, treeOf } from "@repo/tools";
import { mergeVerified, resumeMerge, type MergeDeps } from "../src/worker/verified-merge";

const dirs: string[] = [];

async function git(dir: string, ...args: string[]): Promise<string> {
  return (await $`git -C ${dir} ${args}`.quiet().text()).trim();
}

async function setup(): Promise<{ dir: string; candidate: string }> {
  const dir = await mkdtemp(path.join(tmpdir(), "agent-verified-merge-"));
  dirs.push(dir);
  await $`git -C ${dir} init -q -b main`.quiet();
  await git(dir, "config", "user.email", "t@example.com");
  await git(dir, "config", "user.name", "t");
  await writeFile(path.join(dir, "a.txt"), "base\n");
  await git(dir, "add", "-A");
  await git(dir, "commit", "-q", "-m", "base");
  await git(dir, "checkout", "-q", "-b", "session");
  await writeFile(path.join(dir, "b.txt"), "session\n");
  await git(dir, "add", "-A");
  await git(dir, "commit", "-q", "-m", "agent: session work");
  const candidate = await git(dir, "rev-parse", "HEAD");
  await git(dir, "checkout", "-q", "main");
  return { dir, candidate };
}

async function advanceMainElsewhere(dir: string): Promise<void> {
  await writeFile(path.join(dir, "c.txt"), "other session\n");
  await git(dir, "add", "-A");
  await git(dir, "commit", "-q", "-m", "other work");
}

interface Recorder {
  readonly deps: MergeDeps;
  readonly intents: MergeIntent[];
  readonly merged: MergedCommit[];
  readonly reverified: string[];
}

function recorder(reverifyVerdict: TurnVerdict = { kind: "verified" }, dir = ""): Recorder {
  const intents: MergeIntent[] = [];
  const merged: MergedCommit[] = [];
  const reverified: string[] = [];
  return {
    intents,
    merged,
    reverified,
    deps: {
      withMergeLock: (task) => task(),
      reverify: async (sha) => {
        reverified.push(sha);
        return { verdict: reverifyVerdict, tree: (await treeOf(dir, sha)) ?? "" };
      },
      recordIntent: async (intent) => void intents.push(intent),
      recordMerged: async (commit) => void merged.push(commit),
      clearIntent: async () => {},
      now: () => new Date("2026-12-10T00:00:00Z"),
    },
  };
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("mergeVerified", () => {
  it("merges the exact candidate without re-verifying when main has not advanced", async () => {
    const { dir, candidate } = await setup();
    const rec = recorder();
    const outcome = await mergeVerified({ repoDir: dir, candidateSha: candidate, verifiedTreeHash: (await treeOf(dir, candidate)) ?? "", message: "merge session" }, rec.deps);
    expect(outcome).toMatchObject({ kind: "merged", reverified: false });
    expect(rec.reverified).toEqual([]);
    expect(rec.intents).toHaveLength(1);
    expect(await revParse(dir, "refs/heads/main")).toBe(rec.merged[0]?.mergeSha ?? "missing");
  });

  it("re-verifies the merge result when main advanced, and leaves main untouched when that fails", async () => {
    const { dir, candidate } = await setup();
    await advanceMainElsewhere(dir);
    const mainBefore = await revParse(dir, "refs/heads/main");
    const rec = recorder({ kind: "failed", reasons: ["build failed on the combined result"] }, dir);
    const outcome = await mergeVerified({ repoDir: dir, candidateSha: candidate, verifiedTreeHash: (await treeOf(dir, candidate)) ?? "", message: "merge session" }, rec.deps);
    expect(outcome).toMatchObject({ kind: "blocked", verdict: { kind: "blocked", reason: "main-advanced-reverify-failed" } });
    expect(rec.reverified).toHaveLength(1);
    expect(rec.intents).toEqual([]);
    expect(await revParse(dir, "refs/heads/main")).toBe(mainBefore);
  });

  it("merges a re-verified result and records its tree as the verified tree", async () => {
    const { dir, candidate } = await setup();
    await advanceMainElsewhere(dir);
    const rec = recorder({ kind: "verified" }, dir);
    const outcome = await mergeVerified({ repoDir: dir, candidateSha: candidate, verifiedTreeHash: (await treeOf(dir, candidate)) ?? "", message: "merge session" }, rec.deps);
    expect(outcome).toMatchObject({ kind: "merged", reverified: true });
    const mergeSha = rec.merged[0]?.mergeSha ?? "";
    expect(rec.merged[0]?.verifiedTreeHash).toBe((await treeOf(dir, mergeSha)) ?? "missing");
    expect(await Bun.file(path.join(dir, "c.txt")).exists()).toBe(true);
    expect(await Bun.file(path.join(dir, "b.txt")).exists()).toBe(true);
  });
});

describe("resumeMerge", () => {
  it("finalizes a merge that advanced main before the worker crashed, without moving main twice", async () => {
    const { dir, candidate } = await setup();
    const first = recorder();
    await mergeVerified({ repoDir: dir, candidateSha: candidate, verifiedTreeHash: (await treeOf(dir, candidate)) ?? "", message: "merge session" }, first.deps);
    const intent = first.intents[0];
    if (!intent) throw new Error("expected an intent");
    const mainAfter = await revParse(dir, "refs/heads/main");
    const second = recorder();
    expect(await resumeMerge(dir, intent, second.deps)).toMatchObject({ kind: "merged", mergeSha: intent.mergeSha });
    expect(await revParse(dir, "refs/heads/main")).toBe(mainAfter);
  });

  it("completes a merge whose intent was recorded but main never moved", async () => {
    const { dir, candidate } = await setup();
    const mainSha = (await revParse(dir, "refs/heads/main")) ?? "";
    const tree = (await treeOf(dir, candidate)) ?? "";
    const mergeSha = await git(dir, "commit-tree", tree, "-p", mainSha, "-p", candidate, "-m", "merge session");
    const rec = recorder();
    expect(await resumeMerge(dir, { candidateSha: candidate, expectedMainSha: mainSha, mergeSha, mergeTree: tree }, rec.deps)).toMatchObject({ kind: "merged" });
    expect(await revParse(dir, "refs/heads/main")).toBe(mergeSha);
  });

  it("blocks when main moved somewhere else before the interrupted merge resumed", async () => {
    const { dir, candidate } = await setup();
    const mainSha = (await revParse(dir, "refs/heads/main")) ?? "";
    const tree = (await treeOf(dir, candidate)) ?? "";
    const mergeSha = await git(dir, "commit-tree", tree, "-p", mainSha, "-p", candidate, "-m", "merge session");
    await advanceMainElsewhere(dir);
    const moved = await revParse(dir, "refs/heads/main");
    const rec = recorder();
    expect(await resumeMerge(dir, { candidateSha: candidate, expectedMainSha: mainSha, mergeSha, mergeTree: tree }, rec.deps)).toMatchObject({ kind: "blocked" });
    expect(await revParse(dir, "refs/heads/main")).toBe(moved);
  });
});
