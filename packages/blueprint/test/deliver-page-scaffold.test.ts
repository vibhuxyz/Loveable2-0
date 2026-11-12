import { describe, expect, test } from "bun:test";
import type { Runtime } from "@repo/agent-core";
import { APP_CONFIG_PATH, MODULE_PROJECT_MARKER_PATH, parseConfigFile } from "@repo/modules";
import { HOME_PAGE_CONFIG_PATH, PageScaffoldError, THEME_CONFIG_PATH, deliverPageScaffold } from "../src";

const page = {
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

function memoryRuntime(): { runtime: Runtime; files: Map<string, string> } {
  const files = new Map<string, string>();
  const runtime: Runtime = {
    readFile: async (path) => {
      const content = files.get(path);
      if (content === undefined) throw new Error(`ENOENT: no such file ${path}`);
      return content;
    },
    writeFile: async (path, content) => {
      files.set(path, content);
    },
    listDir: async () => [],
    exec: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
  };
  return { runtime, files };
}

const options = (runtime: Runtime) => ({ runtime, projectTree: ["next.config.ts", "src/app/page.tsx"] });

describe("deliverPageScaffold", () => {
  test("writes the renderer, the hero and its settings, the home settings and a thin page", async () => {
    const { runtime, files } = memoryRuntime();
    const result = await deliverPageScaffold(page, options(runtime));
    expect(files.has(MODULE_PROJECT_MARKER_PATH)).toBe(true);
    expect(files.has("src/components/patterns/hero/cinematic-hero.tsx")).toBe(true);
    expect(files.has("src/components/patterns/hero/cinematic-hero.settings.ts")).toBe(true);
    expect(files.has("src/components/patterns/page/page-config.ts")).toBe(true);
    expect(result.written).toContain(HOME_PAGE_CONFIG_PATH);
    const home = parseConfigFile(files.get(HOME_PAGE_CONFIG_PATH) ?? "");
    expect(home.ok && home.parts.value).toEqual(page);
    expect(files.get("src/app/page.tsx")).toContain("<RenderPage page={home} theme={theme} />");
  });

  test("writes app and theme settings, with the given site name and theme", async () => {
    const { runtime, files } = memoryRuntime();
    await deliverPageScaffold(page, { ...options(runtime), siteName: "Atelier", theme: { radius: "pill", motionSpeed: "slow" } });
    const app = parseConfigFile(files.get(APP_CONFIG_PATH) ?? "");
    const theme = parseConfigFile(files.get(THEME_CONFIG_PATH) ?? "");
    expect(app.ok && app.parts.value).toEqual({ siteName: "Atelier", ejected: { moduleIds: [], sectionIds: [] } });
    expect(theme.ok && theme.parts.value).toEqual({ radius: "pill", motionSpeed: "slow" });
  });

  test("a second delivery changes nothing and keeps edited settings", async () => {
    const { runtime, files } = memoryRuntime();
    await deliverPageScaffold(page, options(runtime));
    const edited = (files.get(HOME_PAGE_CONFIG_PATH) ?? "").replace('"align": "start"', '"align": "center"');
    files.set(HOME_PAGE_CONFIG_PATH, edited);
    const second = await deliverPageScaffold(page, options(runtime));
    expect(second.written).toEqual([]);
    expect(files.get(HOME_PAGE_CONFIG_PATH)).toBe(edited);
  });

  test("rejects a page that does not match the schema and writes nothing", async () => {
    const { runtime, files } = memoryRuntime();
    const bad = { ...page, sections: { hero: { ...page.sections.hero, settings: { ...page.sections.hero.settings, layout: { align: "left", height: "full" } } } } };
    await expect(deliverPageScaffold(bad, options(runtime))).rejects.toBeInstanceOf(PageScaffoldError);
    expect(files.size).toBe(0);
  });
});
