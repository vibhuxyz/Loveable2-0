import { afterEach, describe, expect, it } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { $ } from "bun";
import { compareAndWrite, contentSha256, type Runtime } from "@repo/agent-core";
import type { WriteFence } from "@repo/planner";
import { bash } from "@repo/tools";
import { createFencedBash } from "../src/task-run";

const dirs: string[] = [];
const OWNED = "src/mine/";
const fence: WriteFence = {
  ownedPrefixes: [OWNED],
  check: (target) => (target.startsWith(OWNED) ? { allowed: true, path: target } : { allowed: false, path: target, reason: "not owned" }),
};

async function workspace(): Promise<{ dir: string; runtime: Runtime }> {
  const dir = await mkdtemp(path.join(tmpdir(), "fenced-bash-"));
  dirs.push(dir);
  await mkdir(path.join(dir, "src/mine"), { recursive: true });
  await writeFile(path.join(dir, "src/other.ts"), "committed\n");
  await writeFile(path.join(dir, "src/mine/a.ts"), "mine\n");
  await $`git -C ${dir} init -q && git -C ${dir} config user.email t@example.com && git -C ${dir} config user.name t && git -C ${dir} add -A && git -C ${dir} commit -qm base`.quiet();
  const exec: Runtime["exec"] = async (argv) => {
    const proc = Bun.spawn(argv, { cwd: dir, stdout: "pipe", stderr: "pipe" });
    const [stdout, stderr, exitCode] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
    return { stdout, stderr, exitCode };
  };
  const runtime: Runtime = {
    readFile: (relative) => readFile(path.join(dir, relative), "utf8"),
    writeFile: (relative, content) => writeFile(path.join(dir, relative), content),
    writeFileIfMatch: compareAndWrite({ readIfExists: async () => undefined, replace: async () => {} }),
    listDir: async () => [],
    exec,
  };
  return { dir, runtime };
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("fenced bash", () => {
  it("restores the exact pre-command content of an already-dirty file it does not own and keeps owned changes", async () => {
    const { dir, runtime } = await workspace();
    await writeFile(path.join(dir, "src/other.ts"), "another agent's unsaved change\n");
    const fenced = createFencedBash(fence).wrap(bash);
    const script = "echo task >> src/mine/a.ts && echo clobbered > src/other.ts && echo stray > src/stray.ts";
    await expect(fenced.execute({ argv: ["sh", "-c", script] }, { runtime })).rejects.toThrow("changes were undone: src/other.ts, src/stray.ts");
    expect(await readFile(path.join(dir, "src/other.ts"), "utf8")).toBe("another agent's unsaved change\n");
    expect(existsSync(path.join(dir, "src/stray.ts"))).toBe(false);
    expect(await readFile(path.join(dir, "src/mine/a.ts"), "utf8")).toBe("mine\ntask\n");
  });

  it("passes commands that stay inside the fence through unchanged", async () => {
    const { dir, runtime } = await workspace();
    const result = await createFencedBash(fence).wrap(bash).execute({ argv: ["sh", "-c", "echo ok > src/mine/b.ts"] }, { runtime });
    expect(result).toContain("exit code: 0");
    expect(contentSha256(await readFile(path.join(dir, "src/mine/b.ts"), "utf8"))).toBe(contentSha256("ok\n"));
  });
});
