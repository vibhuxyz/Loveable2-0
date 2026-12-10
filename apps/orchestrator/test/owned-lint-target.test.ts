import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MAX_LINT_PATHS } from "../src/executor/verifier/constants";
import { ownedLintTarget } from "../src/executor/verifier/owned-lint-target";

const dirs: { root: string; outside: string } = { root: "", outside: "" };

async function touch(relativePath: string): Promise<void> {
  const path = join(dirs.root, relativePath);
  await mkdir(join(path, ".."), { recursive: true });
  await writeFile(path, "export {};\n");
}

beforeEach(async () => {
  dirs.root = await mkdtemp(join(tmpdir(), "lint-target-"));
  dirs.outside = await mkdtemp(join(tmpdir(), "lint-outside-"));
});

afterEach(async () => {
  await Promise.all([rm(dirs.root, { recursive: true, force: true }), rm(dirs.outside, { recursive: true, force: true })]);
});

describe("ownedLintTarget", () => {
  it("lists an owned code file", async () => {
    await touch("src/app/page.tsx");
    expect(await ownedLintTarget(dirs.root, ["src/app/page.tsx"])).toEqual({ kind: "paths", paths: ["src/app/page.tsx"] });
  });

  it("expands an owned folder to its code files, sorted", async () => {
    await Promise.all([touch("src/admin/z.tsx"), touch("src/admin/a/page.tsx"), touch("src/admin/logo.png")]);
    expect(await ownedLintTarget(dirs.root, ["src/admin/**"])).toEqual({
      kind: "paths",
      paths: ["src/admin/a/page.tsx", "src/admin/z.tsx"],
    });
  });

  it("has nothing to lint for missing paths, resources and non-code files", async () => {
    await touch("prisma/schema.prisma");
    expect(await ownedLintTarget(dirs.root, ["src/missing.tsx", "prisma/schema.prisma", "db:Product"])).toEqual({ kind: "none" });
  });

  it("ignores a symlink that points outside the workspace", async () => {
    await writeFile(join(dirs.outside, "secret.ts"), "export {};\n");
    await mkdir(join(dirs.root, "src"), { recursive: true });
    await symlink(join(dirs.outside, "secret.ts"), join(dirs.root, "src/link.ts"));
    expect(await ownedLintTarget(dirs.root, ["src/link.ts"])).toEqual({ kind: "none" });
  });

  it("falls back to linting the project when a task owns too many files", async () => {
    await Promise.all(Array.from({ length: MAX_LINT_PATHS + 1 }, (_, index) => touch(`src/many/file-${index}.ts`)));
    expect(await ownedLintTarget(dirs.root, ["src/many/**"])).toEqual({ kind: "project" });
  });
});
