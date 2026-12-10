import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MAX_FALLBACK_BYTES } from "../src/build-output";
import { runLint } from "../src/checks";
import { runCommand } from "../src/checks/run-command";
import { toCheckResult } from "../src/checks/to-result";
import { parseTscErrors } from "../src/parser";

const SLEEP_SECONDS = "5";
const SHORT_TIMEOUT_MS = 200;
const GENEROUS_TIMEOUT_MS = 10_000;

const workspace: { dir: string } = { dir: "" };

beforeEach(async () => {
  workspace.dir = await mkdtemp(join(tmpdir(), "verify-checks-"));
});

afterEach(async () => {
  await rm(workspace.dir, { recursive: true, force: true });
});

describe("runCommand", () => {
  it("returns the exit code and the combined output", async () => {
    const result = await runCommand({
      argv: ["sh", "-c", "echo out; echo err >&2; exit 3"],
      cwd: workspace.dir,
      timeoutMs: GENEROUS_TIMEOUT_MS,
    });
    expect(result).toEqual({ kind: "exited", exitCode: 3, output: "out\n\nerr\n" });
  });

  it("kills a command that runs past its timeout", async () => {
    const result = await runCommand({ argv: ["sleep", SLEEP_SECONDS], cwd: workspace.dir, timeoutMs: SHORT_TIMEOUT_MS });
    expect(result.kind).toBe("timedOut");
  });

  it("stops a command when the signal aborts", async () => {
    const controller = new AbortController();
    const pending = runCommand({
      argv: ["sleep", SLEEP_SECONDS],
      cwd: workspace.dir,
      timeoutMs: GENEROUS_TIMEOUT_MS,
      signal: controller.signal,
    });
    controller.abort();
    expect(await pending).toEqual({ kind: "aborted" });
  });
});

describe("toCheckResult", () => {
  it("parses the errors of a failed command", () => {
    const output = "src/a.ts(2,3): error TS2304: Cannot find name 'x'.";
    expect(toCheckResult("tsc", { kind: "exited", exitCode: 2, output }, parseTscErrors)).toEqual({
      ok: false,
      check: "tsc",
      errors: [{ file: "src/a.ts", line: 2, col: 3, message: "Cannot find name 'x'." }],
    });
  });

  it("keeps the end of unparsable output", () => {
    const result = toCheckResult("tsc", { kind: "exited", exitCode: 1, output: "boom" }, parseTscErrors);
    expect(result.errors).toEqual([{ message: "boom" }]);
  });

  it("keeps the end of long unparsable output within the byte cap", () => {
    const output = `${"banner line\n".repeat(2_000)}the real cause`;
    const [only] = toCheckResult("build", { kind: "exited", exitCode: 1, output }, () => []).errors;
    expect(only?.message.endsWith("the real cause")).toBe(true);
    expect(Buffer.byteLength(only?.message ?? "", "utf8")).toBeLessThanOrEqual(MAX_FALLBACK_BYTES);
  });

  it("says so when a failed command printed nothing", () => {
    const result = toCheckResult("build", { kind: "exited", exitCode: 1, output: "  \n" }, () => []);
    expect(result.errors).toEqual([{ message: "build failed and printed no output" }]);
  });

  it("names the check and the limit on a timeout", () => {
    const result = toCheckResult("build", { kind: "timedOut", timeoutMs: 300_000, output: "" }, () => []);
    expect(result).toEqual({ ok: false, check: "build", errors: [{ message: "build timed out after 300s" }] });
  });
});

describe("runLint", () => {
  it("passes the given paths to the project's lint script", async () => {
    const script = "sh -c 'printf \"%s|\" \"$@\" > linted.txt' --";
    await writeFile(join(workspace.dir, "package.json"), JSON.stringify({ scripts: { lint: script } }));
    const result = await runLint(workspace.dir, { paths: ["src/a page.tsx", "src/b.ts"] });
    expect(result.ok).toBe(true);
    expect(await Bun.file(join(workspace.dir, "linted.txt")).text()).toBe("src/a page.tsx|src/b.ts|");
  });

  it("passes when the project has no lint script", async () => {
    await writeFile(join(workspace.dir, "package.json"), JSON.stringify({ scripts: {} }));
    expect(await runLint(workspace.dir, { paths: ["src/a.ts"] })).toEqual({ ok: true, check: "lint", errors: [] });
  });
});
