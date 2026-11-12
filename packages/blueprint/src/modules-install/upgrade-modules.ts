import type { Runtime } from "@repo/agent-core";
import { APP_CONFIG_PATH, checksumFiles, fillMissingSettings, formatConfigFile, parseConfigFile, type ModuleDefinition, type ModuleFile } from "@repo/modules";
import { MODULE_DEFINITIONS } from "@repo/modules/library";
import { readModuleSources } from "@repo/modules/server";
import { readAppConfig } from "@repo/tools";
import type { InstalledModule } from "@repo/ui-system/app-config";
import { deliverFile } from "../patterns/deliver-patterns";
import { fileExists } from "../patterns/file-exists";
import { ModuleInstallError, installedRecord } from "./module-record";

const OBSOLETE_FILE_CONTENT = "export {};\n";

export type UpgradeOutcome =
  | { id: string; status: "current"; version: string }
  | { id: string; status: "upgraded"; from: string; to: string; obsoleteFiles: readonly string[]; settingsAdded: readonly string[]; settingsNote?: string }
  | { id: string; status: "ejected"; version: string }
  | { id: string; status: "modified"; version: string; changedFiles: readonly string[] }
  | { id: string; status: "unknown"; version: string };

export interface UpgradeModulesOptions {
  readonly runtime: Runtime;
  readonly definitions?: readonly ModuleDefinition[];
  readonly onlyIds?: readonly string[];
}

function corePath(moduleId: string, relative: string): string {
  return `src/modules/${moduleId}/core/${relative}`;
}

type CoreRead = { kind: "file"; file: ModuleFile } | { kind: "missing"; path: string };

async function readInstalledCore(runtime: Runtime, record: InstalledModule): Promise<CoreRead[]> {
  return Promise.all(
    record.coreFiles.map(async (relative): Promise<CoreRead> => {
      const path = corePath(record.id, relative);
      return (await fileExists(runtime, path)) ? { kind: "file", file: { path, content: await runtime.readFile(path) } } : { kind: "missing", path };
    }),
  );
}

async function changedFilesOf(runtime: Runtime, record: InstalledModule): Promise<string[]> {
  const reads = await readInstalledCore(runtime, record);
  const missing = reads.flatMap((read) => (read.kind === "missing" ? [read.path] : []));
  if (missing.length > 0) return missing;
  const files = reads.flatMap((read) => (read.kind === "file" ? [read.file] : []));
  return checksumFiles(files) === record.coreChecksum ? [] : record.coreFiles.map((relative) => corePath(record.id, relative));
}

interface SettingsMigration {
  readonly added: readonly string[];
  readonly note?: string;
}

async function migrateSettings(runtime: Runtime, definition: ModuleDefinition, shipped: ModuleFile, appPath: string): Promise<SettingsMigration> {
  if (!(await fileExists(runtime, appPath))) return { added: [] };
  const current = parseConfigFile(await runtime.readFile(appPath));
  const defaults = parseConfigFile(shipped.content);
  if (!current.ok || !defaults.ok) return { added: [], note: `${appPath} is not in the canonical settings format; new settings were not added` };
  const filled = fillMissingSettings(current.parts.value, defaults.parts.value);
  if (filled.added.length === 0) return { added: [] };
  if (!definition.settingsSchema.safeParse(filled.value).success) return { added: [], note: `${appPath} does not match the new settings schema; review it` };
  await runtime.writeFile(appPath, formatConfigFile({ ...current.parts, value: filled.value }));
  return { added: filled.added };
}

async function upgradeOne(runtime: Runtime, record: InstalledModule, definition: ModuleDefinition, isEjected: boolean): Promise<{ outcome: UpgradeOutcome; next: InstalledModule }> {
  if (isEjected) return { outcome: { id: record.id, status: "ejected", version: record.version }, next: record };
  const changedFiles = await changedFilesOf(runtime, record);
  if (changedFiles.length > 0) return { outcome: { id: record.id, status: "modified", version: record.version, changedFiles }, next: record };
  if (definition.manifest.version === record.version) return { outcome: { id: record.id, status: "current", version: record.version }, next: record };
  const sources = await readModuleSources(record.id);
  await Promise.all(sources.core.map((file) => deliverFile(runtime, file)));
  const next = installedRecord(definition, sources);
  const kept = new Set(next.coreFiles);
  const obsoleteFiles = record.coreFiles.filter((relative) => !kept.has(relative)).map((relative) => corePath(record.id, relative));
  await Promise.all(obsoleteFiles.map((path) => runtime.writeFile(path, OBSOLETE_FILE_CONTENT)));
  const settings = await migrateSettings(runtime, definition, sources.config, sources.config.path);
  const outcome: UpgradeOutcome = { id: record.id, status: "upgraded", from: record.version, to: next.version, obsoleteFiles, settingsAdded: settings.added, ...(settings.note ? { settingsNote: settings.note } : {}) };
  return { outcome, next };
}

export async function upgradeModules(options: UpgradeModulesOptions): Promise<readonly UpgradeOutcome[]> {
  const { runtime, definitions = MODULE_DEFINITIONS, onlyIds } = options;
  const state = await readAppConfig(runtime);
  if (state.kind !== "valid") throw new ModuleInstallError(state.kind === "missing" ? `${APP_CONFIG_PATH} does not exist` : state.reason);
  const byId = new Map(definitions.map((definition) => [definition.manifest.id as string, definition]));
  const ejected = new Set(state.config.ejected.moduleIds);
  const selected = state.config.modules.filter((record) => onlyIds === undefined || onlyIds.includes(record.id));
  const results = await Promise.all(
    selected.map(async (record) => {
      const definition = byId.get(record.id);
      if (!definition) return { outcome: { id: record.id, status: "unknown", version: record.version } as UpgradeOutcome, next: record };
      return upgradeOne(runtime, record, definition, ejected.has(record.id));
    }),
  );
  if (results.some((result) => result.outcome.status === "upgraded")) {
    const upgraded = new Map(results.map((result) => [result.next.id, result.next]));
    const modules = state.config.modules.map((record) => upgraded.get(record.id) ?? record);
    await runtime.writeFile(APP_CONFIG_PATH, formatConfigFile({ ...state.parts, value: { ...state.config, modules } }));
  }
  return results.map((result) => result.outcome);
}
