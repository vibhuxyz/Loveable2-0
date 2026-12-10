import { afterEach, describe, expect, it } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { $ } from "bun";
import { execInDir } from "@repo/tools";
import { withWorkspace } from "../src/worker/locks";
import { reconcileRevision, revisionVerdict, runStable, runtimeConfigSha256 } from "../src/worker/workspace-revision";

const dirs: string[] = [];
const IDENTITY = { treeHash: "t1", lockfileSha256: "l", buildIdSha256: "b1", runtimeConfigSha256: "r" };

async function repo(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "revision-"));
  dirs.push(dir);
  await $`git -C ${dir} init -q && git -C ${dir} config user.email t@example.com && git -C ${dir} config user.name t`.quiet();
  await Promise.all(Object.entries(files).map(([name, content]) => writeFile(path.join(dir, name), content)));
  return dir;
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("revisionVerdict", () => {
  it("blocks a verified turn whose files changed after verification", () => {
    const verdict = revisionVerdict({ kind: "verified" }, { compile: IDENTITY, browser: { treeHash: "t1", buildIdSha256: "b1" } }, "t2");
    expect(verdict).toMatchObject({ kind: "blocked", reason: "changed-after-verify" });
  });

  it("blocks when the browser check ran against a different build", () => {
    const verdict = revisionVerdict({ kind: "verified" }, { compile: IDENTITY, browser: { treeHash: "t1", buildIdSha256: "other" } }, "t1");
    expect(verdict).toMatchObject({ kind: "blocked", reason: "changed-after-verify" });
  });

  it("reports a recorded violation first and leaves failed verdicts alone", () => {
    const state = { compile: IDENTITY, violation: { reason: "changed-during-verify" as const, detail: "x" } };
    expect(revisionVerdict({ kind: "unchecked" }, state, "t1")).toMatchObject({ kind: "blocked", reason: "changed-during-verify" });
    expect(revisionVerdict({ kind: "failed", reasons: ["tsc failed"] }, state, "t9")).toEqual({ kind: "failed", reasons: ["tsc failed"] });
  });

  it("keeps an unchecked turn that matches the compile-verified tree", () => {
    expect(revisionVerdict({ kind: "unchecked" }, { compile: IDENTITY }, "t1")).toEqual({ kind: "unchecked" });
  });
});

describe("runtimeConfigSha256", () => {
  it("changes with any value but never depends on line order", () => {
    const base = runtimeConfigSha256([{ name: ".env", text: "A=1\nB=2\n" }]);
    expect(runtimeConfigSha256([{ name: ".env", text: "B=2\r\nA=1" }])).toBe(base);
    expect(runtimeConfigSha256([{ name: ".env", text: "A=1\nB=3\n" }])).not.toBe(base);
  });
});

describe("runStable", () => {
  it("reports a change made while the check ran", async () => {
    const dir = await repo({ "a.ts": "a" });
    const run = await runStable(dir, async () => {
      await writeFile(path.join(dir, "a.ts"), "changed mid-check");
      return "done";
    });
    expect(run.kind).toBe("changed");
  });

  it("makes a writer wait until the check has finished", async () => {
    const dir = await repo({ "a.ts": "a" });
    const order: string[] = [];
    const check = runStable(dir, async () => {
      await Bun.sleep(30);
      order.push("check");
    });
    await Bun.sleep(5);
    await withWorkspace(dir, async () => void order.push("write"));
    expect((await check).kind).toBe("stable");
    expect(order).toEqual(["check", "write"]);
  });
});

describe("reconcileRevision", () => {
  it("copies drifted paths from the sandbox to the host and then reports in sync", async () => {
    const [sandbox, host] = await Promise.all([repo({ "a.ts": "new", "b.ts": "b" }), repo({ "a.ts": "old", "stale.ts": "x" })]);
    const result = await reconcileRevision({
      sandbox: execInDir(sandbox),
      host: execInDir(host),
      copyToHost: async (file) => writeFile(path.join(host, file), await readFile(path.join(sandbox, file), "utf8")),
      removeFromHost: (file) => rm(path.join(host, file), { force: true }),
    });
    expect(result).toMatchObject({ kind: "reconciled", paths: ["a.ts", "b.ts", "stale.ts"] });
  });

  it("blocks when a path cannot be brought back in sync", async () => {
    const [sandbox, host] = await Promise.all([repo({ "a.ts": "new" }), repo({ "a.ts": "old" })]);
    const result = await reconcileRevision({ sandbox: execInDir(sandbox), host: execInDir(host), copyToHost: async () => {}, removeFromHost: async () => {} });
    expect(result).toMatchObject({ kind: "out-of-sync" });
  });
});
