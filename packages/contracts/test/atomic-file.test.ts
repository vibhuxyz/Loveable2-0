import { afterAll, describe, expect, it } from "bun:test";
import { chmodSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ORPHAN_TEMP_MIN_AGE_MS, isAtomicTempName, replaceFileAtomically, sweepAtomicTemps } from "../src/utils/projectFiles";

const NOW = new Date("2026-12-10T12:00:00Z");
const EXECUTABLE_MODE = 0o755;

describe("atomic file replacement", () => {
  const dir = mkdtempSync(join(tmpdir(), "aw-atomic-"));

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("replaces content, keeps the mode, and leaves no temp file", async () => {
    const script = join(dir, "run.sh");
    writeFileSync(script, "one");
    chmodSync(script, EXECUTABLE_MODE);
    await replaceFileAtomically(script, "two");
    expect(readFileSync(script, "utf8")).toBe("two");
    expect(statSync(script).mode & 0o777).toBe(EXECUTABLE_MODE);
    expect(readdirSync(dir).filter(isAtomicTempName)).toEqual([]);
  });

  it("removes only old orphan temps and reports the young ones it kept", async () => {
    const old = join(dir, "src/.a.ts.aw-tmp-1");
    const young = join(dir, "src/.b.ts.aw-tmp-2");
    await replaceFileAtomically(join(dir, "src/keep.ts"), "kept");
    writeFileSync(old, "partial");
    writeFileSync(young, "in flight");
    utimesSync(old, new Date(NOW.getTime() - ORPHAN_TEMP_MIN_AGE_MS * 2), new Date(NOW.getTime() - ORPHAN_TEMP_MIN_AGE_MS * 2));
    utimesSync(young, NOW, NOW);
    const swept = await sweepAtomicTemps(dir, NOW);
    expect(swept.removed).toEqual(["src/.a.ts.aw-tmp-1"]);
    expect(swept.skipped.map((skip) => skip.path)).toEqual(["src/.b.ts.aw-tmp-2"]);
    expect(swept.isTruncated).toBe(false);
    expect(readdirSync(join(dir, "src")).sort()).toEqual([".b.ts.aw-tmp-2", "keep.ts"]);
  });

  it("never removes the temp of a write that is still running", async () => {
    const target = join(dir, "busy.txt");
    const farFuture = new Date("2099-01-01T00:00:00Z");
    await Promise.all([replaceFileAtomically(target, "x".repeat(1_000_000)), sweepAtomicTemps(dir, farFuture), sweepAtomicTemps(dir, farFuture)]);
    expect(readFileSync(target, "utf8")).toHaveLength(1_000_000);
  });
});
