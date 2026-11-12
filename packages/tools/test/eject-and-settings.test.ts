import { describe, expect, test } from "bun:test";
import { z } from "zod";
import type { ModuleDefinition } from "@repo/modules";
import { formatConfigFile } from "@repo/modules";
import { ejectTool, updateConfigTool, writeFileTool } from "../src";
import { configSchemaFor } from "../src/update-config/config-schemas";
import { memoryRuntime, moduleProjectFiles } from "./memory-runtime";

const HERO_PATH = "src/components/patterns/hero/cinematic-hero.tsx";
const GRID_PATH = "src/components/patterns/commerce/product-grid.tsx";

describe("eject", () => {
  test("unlocks only the ejected section group and records it in app.config.ts", async () => {
    const { runtime, files } = memoryRuntime(moduleProjectFiles());
    await expect(writeFileTool({ path: HERO_PATH, content: "x" }, runtime)).rejects.toThrow(/locked/);
    await ejectTool({ kind: "section", id: "hero" }, runtime);
    expect(files.get("src/app.config.ts")).toContain('"hero"');
    await writeFileTool({ path: HERO_PATH, content: "custom" }, runtime);
    expect(files.get(HERO_PATH)).toBe("custom");
    await expect(writeFileTool({ path: GRID_PATH, content: "x" }, runtime)).rejects.toThrow(/locked/);
  });

  test("is idempotent and keeps ids sorted and unique", async () => {
    const { runtime, files } = memoryRuntime(moduleProjectFiles());
    await ejectTool({ kind: "section", id: "hero" }, runtime);
    await ejectTool({ kind: "section", id: "commerce" }, runtime);
    const second = await ejectTool({ kind: "section", id: "hero" }, runtime);
    expect(second).toContain("already ejected");
    expect(files.get("src/app.config.ts")).toMatch(/"sectionIds": \[\s*"commerce",\s*"hero"\s*\]/);
  });

  test("refuses infrastructure, unknown ids and non-module projects", async () => {
    const { runtime } = memoryRuntime(moduleProjectFiles());
    await expect(ejectTool({ kind: "section", id: "shared" }, runtime)).rejects.toThrow(/choose one of/);
    await expect(ejectTool({ kind: "module", id: "sections" }, runtime)).rejects.toThrow(/choose one of/);
    const bare = memoryRuntime({});
    await expect(ejectTool({ kind: "section", id: "hero" }, bare.runtime)).rejects.toThrow(/not a module project/);
  });

  test("a corrupt app.config.ts keeps everything locked and blocks eject", async () => {
    const { runtime, files } = memoryRuntime(moduleProjectFiles({ "src/app.config.ts": "export default {};" }));
    await expect(writeFileTool({ path: HERO_PATH, content: "x" }, runtime)).rejects.toThrow(/locked/);
    await expect(ejectTool({ kind: "section", id: "hero" }, runtime)).rejects.toThrow(/canonical settings format/);
    expect(files.get("src/app.config.ts")).toBe("export default {};");
  });
});

describe("update_config on app, theme and module settings", () => {
  test("changes the theme defaults and the site name", async () => {
    const { runtime, files } = memoryRuntime(moduleProjectFiles());
    await updateConfigTool({ file: "src/theme.config.ts", patch: { radius: "pill" } }, runtime);
    await updateConfigTool({ file: "src/app.config.ts", patch: { siteName: "Atelier" } }, runtime);
    expect(files.get("src/theme.config.ts")).toContain('"radius": "pill"');
    expect(files.get("src/app.config.ts")).toContain('"siteName": "Atelier"');
  });

  test("changes one colour and one font with a nested patch, leaving the rest of the theme", async () => {
    const { runtime, files } = memoryRuntime(moduleProjectFiles());
    const patch = { palette: { primary: "#16a34a" }, fonts: { heading: "Playfair Display" } };
    await updateConfigTool({ file: "src/theme.config.ts", patch }, runtime);
    const source = files.get("src/theme.config.ts") ?? "";
    expect(source).toContain('"primary": "#16a34a"');
    expect(source).toContain('"heading": "Playfair Display"');
    expect(source).toContain('"background": "#ffffff"');
    expect(source).toContain('"body": "Inter"');
  });

  test("rejects a malformed colour and an unknown font with their exact paths", async () => {
    const { runtime, files } = memoryRuntime(moduleProjectFiles());
    const before = files.get("src/theme.config.ts");
    await expect(updateConfigTool({ file: "src/theme.config.ts", patch: { palette: { primary: "green" } } }, runtime)).rejects.toThrow(/palette\.primary/);
    await expect(updateConfigTool({ file: "src/theme.config.ts", patch: { fonts: { body: "Comic Sans" } } }, runtime)).rejects.toThrow(/fonts\.body/);
    expect(files.get("src/theme.config.ts")).toBe(before);
  });

  test("refuses to change the ejected list, which only eject may do", async () => {
    const { runtime, files } = memoryRuntime(moduleProjectFiles());
    const before = files.get("src/app.config.ts");
    const patch = { ejected: { sectionIds: ["hero"] } };
    await expect(updateConfigTool({ file: "src/app.config.ts", patch }, runtime)).rejects.toThrow(/not changed through update_config/);
    expect(files.get("src/app.config.ts")).toBe(before);
  });

  test("rejects an unknown theme value with its exact path", async () => {
    const { runtime } = memoryRuntime(moduleProjectFiles());
    await expect(updateConfigTool({ file: "src/theme.config.ts", patch: { motionSpeed: "warp" } }, runtime)).rejects.toThrow(/motionSpeed/);
  });

  test("a module's config.ts is checked against that module's schema", async () => {
    const definition: ModuleDefinition = {
      manifest: {
        id: "auth",
        version: "1.0.0",
        title: "Authentication",
        requires: [],
        provides: { models: [], routes: [], components: [], envVars: [], tests: [] },
        hooks: [],
      },
      settingsSchema: z.strictObject({ sessionDays: z.number().int().min(1).max(90) }),
      hooksTypeName: "AuthHooks",
      dependencies: {},
    };
    const file = "src/modules/auth/config.ts";
    expect(configSchemaFor("src/modules/unknown/config.ts")).toBeUndefined();
    const schema = configSchemaFor(file, [definition]);
    expect(schema?.safeParse({ sessionDays: 30 }).success).toBe(true);
    expect(schema?.safeParse({ sessionDays: 400 }).success).toBe(false);
    expect(formatConfigFile({ typeName: "AuthConfig", importPath: "./core/config", value: { sessionDays: 30 } })).toContain("satisfies AuthConfig");
  });
});
