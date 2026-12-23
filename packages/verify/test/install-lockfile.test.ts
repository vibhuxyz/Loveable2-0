import { afterAll, describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { runInstall } from "../src/install";

describe("runInstall", () => {
  let dir = "";

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("leaves the workspace tree unchanged by not writing a lockfile", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "install-lockfile-"));
    await writeFile(path.join(dir, "package.json"), JSON.stringify({ name: "app", workspaces: ["pkg"] }));
    await Bun.write(path.join(dir, "pkg/package.json"), JSON.stringify({ name: "pkg", version: "1.0.0" }));

    const result = await runInstall(dir);

    expect(result.ok).toBe(true);
    expect(existsSync(path.join(dir, "bun.lock"))).toBe(false);
  });
});
