import { describe, expect, test } from "bun:test";
import { MODULE_PROJECT_MARKER_PATH, formatConfigFile } from "@repo/modules";
import { editFileTool, updateConfigTool, writeFileTool } from "../src";
import { SANDBOX_NOT_FOUND, memoryRuntime } from "./memory-runtime";

const HOME_PATH = "src/page-configs/home.page.ts";
const PATTERN_PATH = "src/components/patterns/hero/cinematic-hero.tsx";

const homeConfig = {
  order: ["hero"],
  sections: {
    hero: {
      type: "hero.cinematic",
      settings: {
        content: { title: "Spring", image: { alt: "Coat" }, actions: [{ label: "Shop", href: "/shop" }] },
        layout: { align: "start", height: "full" },
        style: { scrim: "standard", radius: "square" },
        animation: { entrance: "rise", speed: "normal", imageMotion: "zoom" },
      },
    },
  },
};

function moduleProject() {
  return memoryRuntime({
    [MODULE_PROJECT_MARKER_PATH]: "export {}",
    [PATTERN_PATH]: "export {}",
    [HOME_PATH]: formatConfigFile({
      typeName: "PageConfig",
      importPath: "@/components/patterns/page/page-config",
      value: homeConfig,
    }),
  });
}

describe("update_config", () => {
  test("changes only the named values and rewrites only that file", async () => {
    const { runtime, files } = moduleProject();
    const before = new Map(files);
    await updateConfigTool(
      {
        file: HOME_PATH,
        patch: { sections: { hero: { settings: { layout: { align: "center" }, animation: { speed: "slow" } } } } },
      },
      runtime,
    );
    const changed = [...files].filter(([path, content]) => before.get(path) !== content).map(([path]) => path);
    expect(changed).toEqual([HOME_PATH]);
    expect(files.get(HOME_PATH)).toContain('"align": "center"');
    expect(files.get(HOME_PATH)).toContain('"speed": "slow"');
  });

  test("returns the exact path and message for an invalid value and writes nothing", async () => {
    const { runtime, files } = moduleProject();
    const before = files.get(HOME_PATH);
    const patch = { sections: { hero: { settings: { layout: { align: "middle" } } } } };
    await expect(updateConfigTool({ file: HOME_PATH, patch }, runtime)).rejects.toThrow(/INVALID_CONFIG[\s\S]*sections\.hero\.settings\.layout\.align/);
    expect(files.get(HOME_PATH)).toBe(before);
  });

  test("refuses files without a settings schema and missing files", async () => {
    const { runtime } = moduleProject();
    await expect(updateConfigTool({ file: "src/app/page.tsx", patch: {} }, runtime)).rejects.toThrow(/no settings schema/);
    await expect(updateConfigTool({ file: "src/page-configs/about.page.ts", patch: {} }, runtime)).rejects.toThrow(/does not exist/);
  });

  test("refuses a settings file that was hand-edited out of the canonical format", async () => {
    const { runtime, files } = moduleProject();
    files.set(HOME_PATH, "export default { sections: [], } as any;\n");
    await expect(updateConfigTool({ file: HOME_PATH, patch: {} }, runtime)).rejects.toThrow(/canonical settings format/);
  });
});

describe("write rule in a module project", () => {
  test("write_file and edit_file deny section code and settings files", async () => {
    const { runtime } = moduleProject();
    await expect(writeFileTool({ path: PATTERN_PATH, content: "x" }, runtime)).rejects.toThrow(/locked prebuilt code/);
    await expect(editFileTool({ path: PATTERN_PATH, oldString: "export", newString: "x" }, runtime)).rejects.toThrow(/locked/);
    await expect(writeFileTool({ path: HOME_PATH, content: "x" }, runtime)).rejects.toThrow(/only through update_config/);
  });

  test("ordinary app code stays writable", async () => {
    const { runtime, files } = moduleProject();
    await writeFileTool({ path: "src/app/checkout/page.tsx", content: "export {}" }, runtime);
    expect(files.has("src/app/checkout/page.tsx")).toBe(true);
  });

  test("a sandbox-worded missing-file error still means 'not a module project'", async () => {
    const { runtime, files } = memoryRuntime({}, SANDBOX_NOT_FOUND);
    await writeFileTool({ path: PATTERN_PATH, content: "repaired" }, runtime);
    expect(files.get(PATTERN_PATH)).toBe("repaired");
  });

  test("a project without the renderer is not fenced, so existing apps keep working", async () => {
    const { runtime, files } = memoryRuntime({});
    await writeFileTool({ path: PATTERN_PATH, content: "repaired" }, runtime);
    expect(files.get(PATTERN_PATH)).toBe("repaired");
  });
});
