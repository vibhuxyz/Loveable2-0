import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LocalSandboxProvider, type SandboxClient } from "../src";

const LATE_WRITE_WAIT_MS = 1_500;

describe("sandbox exec process groups", () => {
  let workspaceDir: string;
  let provider: LocalSandboxProvider;
  let sandbox: SandboxClient;

  beforeAll(async () => {
    workspaceDir = mkdtempSync(join(tmpdir(), "aw-pgroup-"));
    provider = new LocalSandboxProvider();
    sandbox = await provider.create({ projectId: "pgroup", workspaceDir });
  });

  afterAll(async () => {
    await provider.destroyAll();
    rmSync(workspaceDir, { recursive: true, force: true });
  });

  it("kills a background process when the command returns, so it cannot write later", async () => {
    const result = await sandbox.exec({ argv: ["sh", "-c", "(sleep 0.5 && echo late > late.txt) > /dev/null 2>&1 &"] });
    expect(result.code).toBe(0);
    await Bun.sleep(LATE_WRITE_WAIT_MS);
    expect(existsSync(join(workspaceDir, "late.txt"))).toBe(false);
  });

  it("still returns the output of a normal command", async () => {
    const result = await sandbox.exec({ argv: ["sh", "-c", "echo hello"] });
    expect(result.stdout.trim()).toBe("hello");
  });
});
