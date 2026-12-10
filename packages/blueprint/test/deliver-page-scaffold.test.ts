import { describe, expect, test } from "bun:test";
import { contentSha256 } from "@repo/agent-core";
import type { Runtime } from "@repo/agent-core";
import { readFileSync } from "node:fs";
import path from "node:path";
import { APP_CONFIG_PATH, MODULE_PROJECT_MARKER_PATH, parseConfigFile } from "@repo/modules";
import { DEFAULT_THEME_CONFIG } from "@repo/ui-system/theme-config";
import { APP_LAYOUT_PATH, HOME_PAGE_CONFIG_PATH, PageScaffoldError, THEME_CONFIG_PATH, deliverPageScaffold } from "../src";

const TEMPLATE_LAYOUT = readFileSync(path.resolve(import.meta.dir, "../../../templates/nextjs-fullstack/src/app/layout.tsx"), "utf8");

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
    writeFileIfMatch: async (_path: string, content: string) => ({ kind: "written" as const, sha256: contentSha256(content) }),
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
    await deliverPageScaffold(page, { ...options(runtime), siteName: "Atelier", theme: { ...DEFAULT_THEME_CONFIG, radius: "pill", motionSpeed: "slow" } });
    const app = parseConfigFile(files.get(APP_CONFIG_PATH) ?? "");
    const theme = parseConfigFile(files.get(THEME_CONFIG_PATH) ?? "");
    expect(app.ok && app.parts.value).toEqual({ siteName: "Atelier", modules: [], ejected: { moduleIds: [], sectionIds: [] } });
    expect(theme.ok && theme.parts.value).toEqual({ ...DEFAULT_THEME_CONFIG, radius: "pill", motionSpeed: "slow" });
  });

  test("adds the theme style to the app layout, once", async () => {
    const { runtime, files } = memoryRuntime();
    files.set(APP_LAYOUT_PATH, TEMPLATE_LAYOUT);
    const first = await deliverPageScaffold(page, options(runtime));
    expect(first.written).toContain(APP_LAYOUT_PATH);
    expect(first.skipped).toEqual([]);
    expect(files.get(APP_LAYOUT_PATH)).toContain("<ThemeStyle theme={theme} />");
    const second = await deliverPageScaffold(page, options(runtime));
    expect(second.written).toEqual([]);
  });

  test("reports a missing or unrecognised layout instead of failing", async () => {
    const missing = memoryRuntime();
    const first = await deliverPageScaffold(page, options(missing.runtime));
    expect(first.skipped).toEqual([{ path: APP_LAYOUT_PATH, reason: "does not exist, so the theme is not applied" }]);
    const odd = memoryRuntime();
    odd.files.set(APP_LAYOUT_PATH, "export default function Layout() { return null; }\n");
    const second = await deliverPageScaffold(page, options(odd.runtime));
    expect(second.skipped[0]?.reason).toContain("has no <body> tag");
    expect(odd.files.get(APP_LAYOUT_PATH)).toBe("export default function Layout() { return null; }\n");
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
