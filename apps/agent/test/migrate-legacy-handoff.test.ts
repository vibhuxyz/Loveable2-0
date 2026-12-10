import { afterEach, describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { LegacyHandoff } from "@repo/db";
import { migrateLegacyHandoff } from "../src/worker/handoff-agent";
import { DirRuntime } from "./support/dir-runtime";

const dirs: string[] = [];

async function workspace(files: Record<string, string>): Promise<DirRuntime> {
  const root = await mkdtemp(path.join(tmpdir(), "legacy-handoff-"));
  dirs.push(root);
  await mkdir(path.join(root, "src/app"), { recursive: true });
  await Promise.all(Object.entries(files).map(async ([file, content]) => {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), content);
  }));
  return new DirRuntime(root);
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("migrateLegacyHandoff", () => {
  it("moves app/memory/PRD.md into the database and removes the shadowing app/ folder", async () => {
    const runtime = await workspace({ "app/memory/PRD.md": "# Old notes\n", "memory/PRD.md": "# Newer notes\n" });
    const imported: LegacyHandoff[] = [];
    const result = await migrateLegacyHandoff(runtime, { projectId: "p", sessionId: "s", importHandoff: async (handoff) => void imported.push(handoff) });
    expect(imported.map((handoff) => handoff.content).sort()).toEqual(["# Newer notes", "# Old notes"]);
    expect(result.removedDirs).toEqual(["app/memory", "memory", "app"]);
    expect(existsSync(path.join(runtime.root, "app"))).toBe(false);
    expect(existsSync(path.join(runtime.root, "src/app"))).toBe(true);
  });

  it("keeps a root app/ that still holds other files and leaves it for the build guard", async () => {
    const runtime = await workspace({ "app/memory/PRD.md": "notes", "app/page.tsx": "export default 1;" });
    const result = await migrateLegacyHandoff(runtime, { projectId: "p", sessionId: "s", importHandoff: async () => {} });
    expect(result.imported).toEqual(["app/memory/PRD.md"]);
    expect(result.removedDirs).toEqual(["app/memory"]);
    expect(existsSync(path.join(runtime.root, "app/page.tsx"))).toBe(true);
  });

  it("does nothing when there is no legacy file", async () => {
    const runtime = await workspace({});
    expect(await migrateLegacyHandoff(runtime, { projectId: "p", sessionId: "s", importHandoff: async () => {} })).toEqual({ imported: [], removedDirs: [], skipped: [] });
  });
});
