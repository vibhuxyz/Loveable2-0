import { afterEach, describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execBash, writeFileTool } from "../src";
import { DirRuntime } from "./support/dir-runtime";

const dirs: string[] = [];

async function project(withSourceApp: boolean): Promise<DirRuntime> {
  const root = await mkdtemp(path.join(tmpdir(), "route-root-"));
  dirs.push(root);
  if (withSourceApp) await mkdir(path.join(root, "src/app"), { recursive: true });
  return new DirRuntime(root);
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("route-root guard", () => {
  it("refuses write_file into a root app/ when the project routes from src/app", async () => {
    const runtime = await project(true);
    await expect(writeFileTool({ path: "app/memory/PRD.md", content: "notes" }, runtime)).rejects.toThrow("root app/");
    expect(existsSync(path.join(runtime.root, "app"))).toBe(false);
  });

  it("allows root app/ in a project that has no src/app", async () => {
    const runtime = await project(false);
    await writeFileTool({ path: "app/page.tsx", content: "export default 1;" }, runtime);
    expect(existsSync(path.join(runtime.root, "app/page.tsx"))).toBe(true);
  });

  it("removes a root app/ that a bash command created and fails the call", async () => {
    const runtime = await project(true);
    await expect(execBash({ argv: ["mkdir", "-p", "app/memory"], timeoutMs: 5_000 }, runtime)).rejects.toThrow("was removed");
    expect(existsSync(path.join(runtime.root, "app"))).toBe(false);
    expect(existsSync(path.join(runtime.root, "src/app"))).toBe(true);
  });

  it("removes a root pages/ created by a move", async () => {
    const runtime = await project(true);
    await mkdir(path.join(runtime.root, "src/pages"), { recursive: true });
    await expect(execBash({ argv: ["cp", "-R", "src/pages", "pages"], timeoutMs: 5_000 }, runtime)).rejects.toThrow("root pages/");
    expect(existsSync(path.join(runtime.root, "pages"))).toBe(false);
  });
});
