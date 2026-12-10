import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runBuild } from "../src/checks";
import { findShadowedRouteRoots, shadowingRouteDirs } from "../src/route-roots";

const workspace: { dir: string } = { dir: "" };

async function makeDirs(...dirs: readonly string[]): Promise<void> {
  await Promise.all(dirs.map((dir) => mkdir(join(workspace.dir, dir), { recursive: true })));
}

beforeEach(async () => {
  workspace.dir = await mkdtemp(join(tmpdir(), "verify-route-roots-"));
  await writeFile(join(workspace.dir, "next.config.ts"), "export default {};\n");
});

afterEach(async () => {
  await rm(workspace.dir, { recursive: true, force: true });
});

describe("shadowingRouteDirs", () => {
  it("reports root route folders only when src has route folders", () => {
    expect(shadowingRouteDirs({ root: ["pages", "app"], source: ["app"] })).toEqual(["app", "pages"]);
    expect(shadowingRouteDirs({ root: ["app"], source: [] })).toEqual([]);
  });
});

describe("findShadowedRouteRoots", () => {
  it("flags a root app/ next to src/app and says how to fix it", async () => {
    await makeDirs("app/memory", "src/app");
    const error = findShadowedRouteRoots(workspace.dir);
    expect(error?.file).toBe("app");
    expect(error?.message).toContain("ignores src/app, so every page returns 404");
  });

  it("accepts a project that routes only from src/app", async () => {
    await makeDirs("src/app", "memory");
    expect(findShadowedRouteRoots(workspace.dir)).toBeUndefined();
  });

  it("accepts a project that routes only from the root app/", async () => {
    await makeDirs("app");
    expect(findShadowedRouteRoots(workspace.dir)).toBeUndefined();
  });

  it("ignores projects that are not Next.js", async () => {
    await rm(join(workspace.dir, "next.config.ts"));
    await makeDirs("app", "src/app");
    expect(findShadowedRouteRoots(workspace.dir)).toBeUndefined();
  });
});

describe("runBuild", () => {
  it("fails before building when a root app/ hides src/app", async () => {
    await makeDirs("app/memory", "src/app");
    const result = await runBuild(workspace.dir);
    expect(result.ok).toBe(false);
    expect(result.errors[0]?.file).toBe("app");
  });
});
