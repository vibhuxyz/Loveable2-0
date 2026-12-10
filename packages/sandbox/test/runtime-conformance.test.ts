import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { chmodSync, existsSync, readFileSync, readdirSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ABSENT, contentSha256 } from "@repo/agent-core";
import { sweepOrphanTemps } from "../src/supervisor";
import { RUNTIME_KINDS, localProjectDir, openRuntimeTarget, type RuntimeTarget } from "./support/runtime-targets";

const TEST_TIMEOUT_MS = 30_000;
const LATE_WRITE_WAIT_MS = 1_500;
const EXEC_TIMEOUT_MS = 300;
const EXECUTABLE_MODE = 0o755;
const KILL_DELAYS_MS = Array.from({ length: 20 }, (_, index) => index * 7);
const FAR_FUTURE = new Date("2099-01-01T00:00:00Z");
const WRITER = join(import.meta.dir, "support/interrupted-writer.ts");
const WRITE_BYTES = 64 * 1024 * 1024;

function tempNames(dir: string): string[] {
  return readdirSync(dir).filter((name) => name.includes(".aw-tmp-")).sort();
}

describe.each(RUNTIME_KINDS)("runtime mutation guarantees (%s)", (kind) => {
  let target: RuntimeTarget;

  beforeAll(async () => {
    target = await openRuntimeTarget(kind);
  });

  afterAll(async () => {
    await target.close();
  });

  it("creates only when absent and refuses a stale version", async () => {
    expect(await target.runtime.writeFileIfMatch("a.txt", "one", ABSENT)).toEqual({ kind: "written", sha256: contentSha256("one") });
    expect((await target.runtime.writeFileIfMatch("a.txt", "two", ABSENT)).kind).toBe("conflict");
    expect(readFileSync(join(target.dir, "a.txt"), "utf8")).toBe("one");
  }, TEST_TIMEOUT_MS);

  it("lets exactly one of two concurrent writers from the same version win and leaves no temp file", async () => {
    writeFileSync(join(target.dir, "race.txt"), "base");
    const expected = { kind: "sha256", sha256: contentSha256("base") } as const;
    const results = await Promise.all(["left", "right"].map((content) => target.runtime.writeFileIfMatch("race.txt", content, expected)));
    expect(results.map((result) => result.kind).sort()).toEqual(["conflict", "written"]);
    expect(tempNames(target.dir)).toEqual([]);
  }, TEST_TIMEOUT_MS);

  it("keeps the file mode of the file it replaces", async () => {
    const script = join(target.dir, "run.sh");
    writeFileSync(script, "#!/bin/sh\necho one\n");
    chmodSync(script, EXECUTABLE_MODE);
    const expected = { kind: "sha256", sha256: contentSha256("#!/bin/sh\necho one\n") } as const;
    expect((await target.runtime.writeFileIfMatch("run.sh", "#!/bin/sh\necho two\n", expected)).kind).toBe("written");
    expect(statSync(script).mode & 0o777).toBe(EXECUTABLE_MODE);
  }, TEST_TIMEOUT_MS);

  it("kills a background process when the command returns", async () => {
    await target.runtime.exec(["sh", "-c", "(sleep 0.5 && echo late > late.txt) > /dev/null 2>&1 &"], { timeoutMs: TEST_TIMEOUT_MS });
    await Bun.sleep(LATE_WRITE_WAIT_MS);
    expect(existsSync(join(target.dir, "late.txt"))).toBe(false);
  }, TEST_TIMEOUT_MS);

  it("kills the whole process group on timeout", async () => {
    const started = Date.now();
    const result = await target.runtime.exec(["sh", "-c", "(sleep 0.5 && echo late > timed.txt) & sleep 10"], { timeoutMs: EXEC_TIMEOUT_MS });
    expect(result.exitCode).not.toBe(0);
    expect(Date.now() - started).toBeLessThan(LATE_WRITE_WAIT_MS * 2);
    await Bun.sleep(LATE_WRITE_WAIT_MS);
    expect(existsSync(join(target.dir, "timed.txt"))).toBe(false);
  }, TEST_TIMEOUT_MS);
});

describe.each(["local", "supervisor"] as const)("interrupted writes (%s)", (mode) => {
  it("never leaves a partial file when the writer is killed mid-write, and the sweep clears its orphan temps", async () => {
    const projectId = `interrupted-${mode}-${Date.now()}`;
    const { root, dir } = localProjectDir(projectId);
    const whole = new Set(["a", "b"].map((letter) => contentSha256(letter.repeat(WRITE_BYTES))));
    for (const delayMs of KILL_DELAYS_MS) {
      const writer = Bun.spawn(["bun", WRITER, mode, dir, projectId], { env: { ...process.env, WORKSPACE_ROOT: root }, stdout: "pipe", stderr: "inherit" });
      const first = await writer.stdout.getReader().read();
      expect(new TextDecoder().decode(first.value)).toBe("ready\n");
      await Bun.sleep(delayMs);
      writer.kill("SIGKILL");
      await writer.exited;
      expect(whole.has(contentSha256(readFileSync(join(dir, "big.txt"), "utf8")))).toBe(true);
    }
    const leftovers = tempNames(dir);
    for (const name of leftovers) utimesSync(join(dir, name), new Date(0), new Date(0));
    const swept = await sweepOrphanTemps(dir, FAR_FUTURE);
    expect(swept).toEqual(leftovers.map((name) => join(dir, name)));
    expect(tempNames(dir)).toEqual([]);
  }, TEST_TIMEOUT_MS * 4);
});
