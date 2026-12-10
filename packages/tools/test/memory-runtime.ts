import { compareAndWrite, type Runtime } from "@repo/agent-core";
import { APP_CONFIG_PATH, MODULE_PROJECT_MARKER_PATH, formatConfigFile } from "@repo/modules";
import { DEFAULT_THEME_CONFIG } from "@repo/ui-system/theme-config";

export const SANDBOX_NOT_FOUND = (path: string) => new Error(`[Sandbox sbx_1] File not found: ${path}`);

export function memoryRuntime(
  initial: Record<string, string>,
  notFound: (path: string) => Error = (path) => new Error(`ENOENT: no such file ${path}`),
): { runtime: Runtime; files: Map<string, string> } {
  const files = new Map(Object.entries(initial));
  const runtime: Runtime = {
    readFile: async (path) => {
      const content = files.get(path);
      if (content === undefined) throw notFound(path);
      return content;
    },
    writeFile: async (path, content) => {
      files.set(path, content);
    },
    writeFileIfMatch: compareAndWrite({ readIfExists: async (path) => files.get(path), replace: async (path, content) => void files.set(path, content) }),
    listDir: async () => [],
    exec: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
  };
  return { runtime, files };
}

export function appConfigSource(ejected: { moduleIds: string[]; sectionIds: string[] }): string {
  return formatConfigFile({
    typeName: "AppConfig",
    importPath: "@/components/patterns/page/app-config",
    value: { siteName: "Shop", modules: [], ejected },
  });
}

export function moduleProjectFiles(extra: Record<string, string> = {}): Record<string, string> {
  return {
    [MODULE_PROJECT_MARKER_PATH]: "export {}",
    [APP_CONFIG_PATH]: appConfigSource({ moduleIds: [], sectionIds: [] }),
    "src/components/patterns/hero/cinematic-hero.tsx": "export {}",
    "src/components/patterns/commerce/product-grid.tsx": "export {}",
    "src/theme.config.ts": formatConfigFile({
      typeName: "ThemeConfig",
      importPath: "@/components/patterns/page/theme-config",
      value: DEFAULT_THEME_CONFIG,
    }),
    ...extra,
  };
}
