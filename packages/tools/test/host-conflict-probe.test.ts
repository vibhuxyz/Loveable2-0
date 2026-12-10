import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";
import { contentSha256 } from "@repo/agent-core";
import { hostConflictProbe } from "../src/mutation-journal";

describe("host conflict probe", () => {
  const dir = mkdtempSync(join(tmpdir(), "aw-probe-"));

  beforeAll(async () => {
    await mkdir(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src/a.ts"), "committed\n");
    await $`git -C ${dir} init -q -b main && git -C ${dir} -c user.email=t@t -c user.name=t add -A && git -C ${dir} -c user.email=t@t -c user.name=t commit -q -m base`.quiet();
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("matches the committed version, sees drift, and treats an uncommitted missing file as committed-absent", async () => {
    const probe = await hostConflictProbe(dir);
    expect(await probe.matchesCommitted("src/a.ts")).toBe(true);
    expect(await probe.state("src/a.ts")).toEqual({ kind: "present", sha256: contentSha256("committed\n") });
    writeFileSync(join(dir, "src/a.ts"), "drifted\n");
    expect(await probe.matchesCommitted("src/a.ts")).toBe(false);
    expect(await probe.state("src/new.ts")).toEqual({ kind: "absent" });
    expect(await probe.matchesCommitted("src/new.ts")).toBe(true);
    expect(await probe.state("../outside.ts")).toEqual({ kind: "unreadable", reason: "the path resolves outside the workspace" });
  });
});
