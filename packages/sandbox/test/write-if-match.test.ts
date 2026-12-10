import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ABSENT, FileTooLargeError, contentSha256 } from "@repo/agent-core";
import { LocalSandboxProvider, MAX_FILE_READ_BYTES, SandboxRuntime } from "../src";

describe("sandbox compare-and-write", () => {
  let workspaceDir: string;
  let provider: LocalSandboxProvider;
  let runtime: SandboxRuntime;

  beforeAll(async () => {
    workspaceDir = mkdtempSync(join(tmpdir(), "aw-cas-"));
    provider = new LocalSandboxProvider();
    runtime = new SandboxRuntime(await provider.create({ projectId: "cas", workspaceDir }));
  });

  afterAll(async () => {
    await provider.destroyAll();
    rmSync(workspaceDir, { recursive: true, force: true });
  });

  it("creates a file only when it is absent", async () => {
    expect(await runtime.writeFileIfMatch("new/a.txt", "one", ABSENT)).toEqual({ kind: "written", sha256: contentSha256("one") });
    expect(await runtime.writeFileIfMatch("new/a.txt", "two", ABSENT)).toEqual({ kind: "conflict", current: { kind: "sha256", sha256: contentSha256("one") } });
    expect(readFileSync(join(workspaceDir, "new/a.txt"), "utf8")).toBe("one");
  });

  it("lets exactly one of two concurrent writers from the same version win", async () => {
    writeFileSync(join(workspaceDir, "race.txt"), "base");
    const expected = { kind: "sha256", sha256: contentSha256("base") } as const;
    const results = await Promise.all([runtime.writeFileIfMatch("race.txt", "left", expected), runtime.writeFileIfMatch("race.txt", "right", expected)]);
    expect(results.map((result) => result.kind).sort()).toEqual(["conflict", "written"]);
    const winner = results[0]?.kind === "written" ? "left" : "right";
    expect(readFileSync(join(workspaceDir, "race.txt"), "utf8")).toBe(winner);
    expect(readdirSync(workspaceDir).filter((name) => name.endsWith(".tmp"))).toEqual([]);
  });

  it("refuses to hand back a cut file", async () => {
    writeFileSync(join(workspaceDir, "big.txt"), "x".repeat(MAX_FILE_READ_BYTES + 1));
    await expect(runtime.readFile("big.txt")).rejects.toBeInstanceOf(FileTooLargeError);
  });
});
