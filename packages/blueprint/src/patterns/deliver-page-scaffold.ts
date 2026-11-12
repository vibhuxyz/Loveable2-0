import type { Runtime } from "@repo/agent-core";
import { APP_CONFIG_PATH, formatConfigFile } from "@repo/modules";
import { planPageDelivery } from "@repo/ui-system";
import { type AppConfig } from "@repo/ui-system/app-config";
import { PageConfigSchema, type PageConfig } from "@repo/ui-system/page-config";
import { DEFAULT_THEME_CONFIG, type ThemeConfig } from "@repo/ui-system/theme-config";
import { readPatternFiles } from "@repo/ui-system/server";
import { PatternDeliveryError, deliverFile, type FileOutcome } from "./deliver-patterns";
import { withThemeStyle } from "../theme";
import { isNextProject } from "./pattern-ids-for-task";

export const HOME_PAGE_CONFIG_PATH = "src/page-configs/home.page.ts";
export const APP_HOME_PAGE_PATH = "src/app/page.tsx";
export const THEME_CONFIG_PATH = "src/theme.config.ts";
const DEFAULT_SITE_NAME = "My site";
export const APP_LAYOUT_PATH = "src/app/layout.tsx";

const APP_HOME_PAGE_SOURCE = `import { RenderPage } from "@/components/patterns/page/render-page";
import home from "@/page-configs/home.page";
import theme from "@/theme.config";

export default function HomePage() {
  return <RenderPage page={home} theme={theme} />;
}
`;

interface SettingsFile {
  readonly path: string;
  readonly typeName: string;
  readonly importPath: string;
  readonly value: PageConfig | AppConfig | ThemeConfig;
}

export interface PageScaffoldOptions {
  readonly runtime: Runtime;
  readonly projectTree: readonly string[];
  readonly siteName?: string;
  readonly theme?: ThemeConfig;
}

export interface SkippedFile {
  readonly path: string;
  readonly reason: string;
}

export interface PageScaffoldResult {
  readonly written: readonly string[];
  readonly unchanged: readonly string[];
  readonly skipped: readonly SkippedFile[];
}

export class PageScaffoldError extends Error {
  constructor(readonly issues: readonly string[]) {
    super(`Cannot deliver the page scaffold: ${issues.join("; ")}`);
    this.name = "PageScaffoldError";
  }
}

function parsePage(page: unknown): PageConfig {
  const parsed = PageConfigSchema.safeParse(page);
  if (parsed.success) return parsed.data;
  throw new PageScaffoldError(parsed.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`));
}

async function fileExists(runtime: Runtime, path: string): Promise<boolean> {
  try {
    await runtime.readFile(path);
    return true;
  } catch (error) {
    if (error instanceof Error && /ENOENT|not found|no such file|does not exist/i.test(error.message)) return false;
    throw error;
  }
}

async function deliverSettingsFile(runtime: Runtime, file: SettingsFile): Promise<FileOutcome> {
  if (await fileExists(runtime, file.path)) return { path: file.path, isWritten: false };
  const { typeName, importPath, value } = file;
  return deliverFile(runtime, { path: file.path, content: formatConfigFile({ typeName, importPath, value }) });
}

function settingsFilesFor(page: PageConfig, options: PageScaffoldOptions): readonly SettingsFile[] {
  return [
    { path: HOME_PAGE_CONFIG_PATH, typeName: "PageConfig", importPath: "@/components/patterns/page/page-config", value: page },
    {
      path: APP_CONFIG_PATH,
      typeName: "AppConfig",
      importPath: "@/components/patterns/page/app-config",
      value: { siteName: options.siteName ?? DEFAULT_SITE_NAME, ejected: { moduleIds: [], sectionIds: [] } },
    },
    {
      path: THEME_CONFIG_PATH,
      typeName: "ThemeConfig",
      importPath: "@/components/patterns/page/theme-config",
      value: options.theme ?? DEFAULT_THEME_CONFIG,
    },
  ];
}

type LayoutOutcome = { outcome: FileOutcome; skipped?: SkippedFile };

async function deliverLayout(runtime: Runtime): Promise<LayoutOutcome> {
  const outcome = (isWritten: boolean): FileOutcome => ({ path: APP_LAYOUT_PATH, isWritten });
  if (!(await fileExists(runtime, APP_LAYOUT_PATH))) {
    return { outcome: outcome(false), skipped: { path: APP_LAYOUT_PATH, reason: "does not exist, so the theme is not applied" } };
  }
  const current = await runtime.readFile(APP_LAYOUT_PATH);
  const edit = withThemeStyle(current);
  if (!edit.ok) {
    return { outcome: outcome(false), skipped: { path: APP_LAYOUT_PATH, reason: `${edit.reason}, so the theme is not applied` } };
  }
  return { outcome: await deliverFile(runtime, { path: APP_LAYOUT_PATH, content: edit.source }) };
}

export async function deliverPageScaffold(page: unknown, options: PageScaffoldOptions): Promise<PageScaffoldResult> {
  const { runtime, projectTree } = options;
  const validPage = parsePage(page);
  const sectionTypes = [...new Set(Object.values(validPage.sections).map((section) => section.type))];
  const plan = planPageDelivery(sectionTypes);
  const sourceFiles = await readPatternFiles(plan.files, { useClientDirective: isNextProject(projectTree) });
  const [sourceOutcomes, settingsOutcomes, appOutcome, layout] = await Promise.all([
    Promise.all(sourceFiles.map((file) => deliverFile(runtime, file))),
    Promise.all(settingsFilesFor(validPage, options).map((file) => deliverSettingsFile(runtime, file))),
    deliverFile(runtime, { path: APP_HOME_PAGE_PATH, content: APP_HOME_PAGE_SOURCE }),
    deliverLayout(runtime),
  ]);
  const outcomes = [...sourceOutcomes, ...settingsOutcomes, appOutcome, layout.outcome];
  const failures = outcomes.flatMap((outcome) => (outcome.failure ? [{ path: outcome.path, reason: outcome.failure }] : []));
  if (failures.length > 0) throw new PatternDeliveryError(failures);
  return {
    written: outcomes.filter((outcome) => outcome.isWritten).map((outcome) => outcome.path).sort(),
    unchanged: outcomes.filter((outcome) => !outcome.isWritten).map((outcome) => outcome.path).sort(),
    skipped: layout.skipped ? [layout.skipped] : [],
  };
}
