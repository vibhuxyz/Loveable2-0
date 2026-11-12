import type { Runtime } from "@repo/agent-core";
import { APP_CONFIG_PATH, checksumFiles, formatConfigFile, type ModuleDefinition, type ModuleFile } from "@repo/modules";
import { MODULE_DEFINITIONS } from "@repo/modules/library";
import { readModuleSources } from "@repo/modules/server";
import { readAppConfig } from "@repo/tools";
import type { InstalledModule } from "@repo/ui-system/app-config";
import { deliverFile } from "../patterns/deliver-patterns";
import { fileExists } from "../patterns/file-exists";
import { ModuleInstallError, installedRecord } from "./install-module";

export type UpgradeOutcome =
  | { id: string; status: "current"; version: string }
  | { id: string; status: "upgraded"; from: string; to: string; obsoleteFiles: readonly string[] }
  | { id: string; status: "ejected"; version: string }
  | { id: string; status: "modified"; version: string; changedFiles: readonly string[] }
  | { id: string; status: "unknown"; version: string };

export interface UpgradeModulesOptions {
  readonly runtime: Runtime;
  readonly definitions?: readonly ModuleDefinition[];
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
  return { outcome: { id: record.id, status: "upgraded", from: record.version, to: next.version, obsoleteFiles }, next };
}

export async function upgradeModules(options: UpgradeModulesOptions): Promise<readonly UpgradeOutcome[]> {
  const { runtime, definitions = MODULE_DEFINITIONS } = options;
  const state = await readAppConfig(runtime);
  if (state.kind !== "valid") throw new ModuleInstallError(state.kind === "missing" ? `${APP_CONFIG_PATH} does not exist` : state.reason);
  const byId = new Map(definitions.map((definition) => [definition.manifest.id as string, definition]));
  const ejected = new Set(state.config.ejected.moduleIds);
  const results = await Promise.all(
    state.config.modules.map(async (record) => {
      const definition = byId.get(record.id);
      if (!definition) return { outcome: { id: record.id, status: "unknown", version: record.version } as UpgradeOutcome, next: record };
      return upgradeOne(runtime, record, definition, ejected.has(record.id));
    }),
  );
  if (results.some((result) => result.outcome.status === "upgraded")) {
    const modules = results.map((result) => result.next);
    await runtime.writeFile(APP_CONFIG_PATH, formatConfigFile({ ...state.parts, value: { ...state.config, modules } }));
  }
  return results.map((result) => result.outcome);
}
