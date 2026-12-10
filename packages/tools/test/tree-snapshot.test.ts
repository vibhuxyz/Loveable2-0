import { afterEach, describe, expect, it } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { $ } from "bun";
import { differingPaths, execInDir, snapshotTree, type TreeSnapshot } from "../src/tree-snapshot";

const dirs: string[] = [];

async function repo(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "tree-snapshot-"));
  dirs.push(dir);
  await $`git -C ${dir} init -q && git -C ${dir} config user.email t@example.com && git -C ${dir} config user.name t`.quiet();
  await writeFile(path.join(dir, ".gitignore"), "node_modules\n");
  await writeFile(path.join(dir, "a.ts"), "a");
  await $`git -C ${dir} add -A && git -C ${dir} commit -qm base`.quiet();
  return dir;
}

async function snap(dir: string): Promise<TreeSnapshot> {
  const result = await snapshotTree(execInDir(dir));
  if (result.kind !== "ok") throw new Error(result.reason);
  return result.snapshot;
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("snapshotTree", () => {
  it("hashes dirty and untracked content without touching the real index", async () => {
    const dir = await repo();
    const clean = await snap(dir);
    expect(clean.treeHash).toBe((await $`git -C ${dir} rev-parse HEAD^{tree}`.text()).trim());
    await writeFile(path.join(dir, "a.ts"), "changed");
    await writeFile(path.join(dir, "new file.ts"), "new");
    await writeFile(path.join(dir, "node_modules"), "ignored");
    const dirty = await snap(dir);
    expect(dirty.treeHash).not.toBe(clean.treeHash);
    expect(differingPaths(clean.blobs, dirty.blobs)).toEqual(["a.ts", "new file.ts"]);
    expect((await $`git -C ${dir} diff --cached --name-only`.text()).trim()).toBe("");
  });

  it("gives the same hash for the same content in two different repositories", async () => {
    const [left, right] = await Promise.all([repo(), repo()]);
    await Promise.all([writeFile(path.join(left, "b.ts"), "same"), writeFile(path.join(right, "b.ts"), "same")]);
    expect((await snap(left)).treeHash).toBe((await snap(right)).treeHash);
  });

  it("sees a same-size rewrite made in the same second as the last index write", async () => {
    const dir = await repo();
    const ROUNDS = 3;
    const SETTLE_MS = 1_100;
    for (let round = 0; round < ROUNDS; round += 1) {
      await writeFile(path.join(dir, "a.ts"), "b");
      await $`git -C ${dir} add -A`.quiet();
      await writeFile(path.join(dir, "a.ts"), "c");
      await Bun.sleep(SETTLE_MS);
      const staged = (await snap(dir)).blobs.get("a.ts");
      const actual = (await $`git -C ${dir} hash-object a.ts`.text()).trim();
      expect(staged).toBe(actual);
    }
  }, 15_000);
});
