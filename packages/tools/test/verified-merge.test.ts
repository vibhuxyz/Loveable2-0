import { afterEach, describe, expect, it } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { $ } from "bun";
import { advanceMain, createMergeCommit, planMerge, revParse, treeOf } from "../src/verified-merge";

const dirs: string[] = [];

async function repo(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "verified-merge-"));
  dirs.push(dir);
  await $`git -C ${dir} init -q -b main`.quiet();
  await $`git -C ${dir} config user.email t@example.com`.quiet();
  await $`git -C ${dir} config user.name t`.quiet();
  await writeFile(path.join(dir, "a.txt"), "one\n");
  await $`git -C ${dir} add -A`.quiet();
  await $`git -C ${dir} commit -q -m base`.quiet();
  return dir;
}

async function commitOn(dir: string, branch: string, file: string, content: string): Promise<string> {
  await $`git -C ${dir} checkout -q ${branch}`.quiet();
  await writeFile(path.join(dir, file), content);
  await $`git -C ${dir} add -A`.quiet();
  await $`git -C ${dir} commit -q -m ${`edit ${file}`}`.quiet();
  return (await $`git -C ${dir} rev-parse HEAD`.text()).trim();
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("verified merge plumbing", () => {
  it("plans a merge whose tree equals the candidate tree when main has not advanced", async () => {
    const dir = await repo();
    await $`git -C ${dir} branch session`.quiet();
    const candidate = await commitOn(dir, "session", "b.txt", "two\n");
    await $`git -C ${dir} checkout -q main`.quiet();
    const plan = await planMerge(dir, candidate);
    expect(plan.kind).toBe("clean");
    if (plan.kind !== "clean") return;
    expect(plan.tree).toBe((await treeOf(dir, candidate)) ?? "");
  });

  it("plans a different tree when main advanced, and reports conflicts", async () => {
    const dir = await repo();
    await $`git -C ${dir} branch session`.quiet();
    const candidate = await commitOn(dir, "session", "a.txt", "session\n");
    await commitOn(dir, "main", "a.txt", "main\n");
    const plan = await planMerge(dir, candidate);
    expect(plan).toMatchObject({ kind: "conflict", paths: ["a.txt"] });
  });

  it("fast-forwards a checked-out main only from the expected commit", async () => {
    const dir = await repo();
    await $`git -C ${dir} branch session`.quiet();
    const candidate = await commitOn(dir, "session", "b.txt", "two\n");
    await $`git -C ${dir} checkout -q main`.quiet();
    const plan = await planMerge(dir, candidate);
    if (plan.kind !== "clean") throw new Error("expected a clean plan");
    const merge = await createMergeCommit(dir, { tree: plan.tree, mainSha: plan.mainSha, candidateSha: candidate, message: "merge session" });
    if (!merge.ok) throw new Error(merge.message);
    expect(await advanceMain(dir, { expectedMainSha: "0".repeat(40), mergeSha: merge.sha })).toMatchObject({ kind: "main-moved" });
    expect(await advanceMain(dir, { expectedMainSha: plan.mainSha, mergeSha: merge.sha })).toEqual({ kind: "advanced" });
    expect(await revParse(dir, "refs/heads/main")).toBe(merge.sha);
    expect(await Bun.file(path.join(dir, "b.txt")).text()).toBe("two\n");
    expect(await advanceMain(dir, { expectedMainSha: plan.mainSha, mergeSha: merge.sha })).toEqual({ kind: "already-advanced" });
  });
});
