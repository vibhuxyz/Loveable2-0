import type { Runtime } from "@repo/agent-core";
import {
  APP_CONFIG_PATH,
  formatConfigFile,
  mergePackageDependencies,
  resolveInstallOrder,
  type ModuleDefinition,
  type ModuleFile,
} from "@repo/modules";
import { MODULE_DEFINITIONS } from "@repo/modules/library";
import { readModuleSources } from "@repo/modules/server";
import { readAppConfig } from "@repo/tools";
import type { AppConfig, InstalledModule } from "@repo/ui-system/app-config";
import { PatternDeliveryError, deliverFile, type FileOutcome } from "../patterns/deliver-patterns";
import { ModuleInstallError, installedRecord } from "./module-record";
import { upgradeModules } from "./upgrade-modules";
import { fileExists } from "../patterns/file-exists";

const PACKAGE_JSON_PATH = "package.json";

export interface InstallModuleOptions {
  readonly runtime: Runtime;
  readonly moduleId: string;
  readonly definitions?: readonly ModuleDefinition[];
}

export interface InstallModuleResult {
  readonly installed: readonly string[];
  readonly written: readonly string[];
  readonly unchanged: readonly string[];
  readonly skipped: readonly { path: string; reason: string }[];
  readonly dependenciesAdded: readonly string[];
}

async function writeAlways(runtime: Runtime, files: readonly ModuleFile[]): Promise<FileOutcome[]> {
  return Promise.all(files.map((file) => deliverFile(runtime, file)));
}

async function writeIfAbsent(runtime: Runtime, files: readonly ModuleFile[]): Promise<FileOutcome[]> {
  return Promise.all(
    files.map(async (file) =>
      (await fileExists(runtime, file.path)) ? { path: file.path, isWritten: false } : deliverFile(runtime, file),
    ),
  );
}

async function addDependencies(runtime: Runtime, dependencies: ModuleDefinition["dependencies"]): Promise<readonly string[]> {
  if (Object.keys(dependencies).length === 0) return [];
  if (!(await fileExists(runtime, PACKAGE_JSON_PATH))) throw new ModuleInstallError("package.json does not exist");
  const merged = mergePackageDependencies(await runtime.readFile(PACKAGE_JSON_PATH), dependencies);
  if (!merged.ok) throw new ModuleInstallError(merged.reason);
  if (merged.added.length > 0) await runtime.writeFile(PACKAGE_JSON_PATH, merged.source);
  return merged.added;
}

function assertNoFailures(outcomes: readonly FileOutcome[]): void {
  const failures = outcomes.flatMap((outcome) => (outcome.failure ? [{ path: outcome.path, reason: outcome.failure }] : []));
  if (failures.length > 0) throw new PatternDeliveryError(failures);
}

async function installOne(runtime: Runtime, definition: ModuleDefinition) {
  const sources = await readModuleSources(definition.manifest.id);
  const outcomes = [
    ...(await writeAlways(runtime, sources.core)),
    ...(await writeIfAbsent(runtime, [...sources.mounts, sources.config, sources.extend])),
  ];
  assertNoFailures(outcomes);
  const dependenciesAdded = await addDependencies(runtime, definition.dependencies);
  return { outcomes, dependenciesAdded, record: installedRecord(definition, sources), skipped: sources.skipped };
}

function withRecords(config: AppConfig, records: readonly InstalledModule[]): AppConfig {
  const modules = [...config.modules, ...records].sort((left, right) => (left.id < right.id ? -1 : 1));
  return { ...config, modules };
}

async function refreshOutdatedRequirements(options: {
  runtime: Runtime;
  definitions: readonly ModuleDefinition[];
  order: readonly string[];
  installed: readonly InstalledModule[];
}): Promise<void> {
  const { runtime, definitions, order, installed } = options;
  const byId = new Map(definitions.map((definition) => [definition.manifest.id as string, definition]));
  const installedById = new Map(installed.map((record) => [record.id, record]));
  const outdated = [...new Set(order.flatMap((id) => byId.get(id)?.manifest.requires ?? []))].filter((id) => {
    const record = installedById.get(id);
    return record !== undefined && record.version !== byId.get(id)?.manifest.version;
  });
  if (outdated.length === 0) return;
  const outcomes = await upgradeModules({ runtime, definitions, onlyIds: outdated });
  const blocked = outcomes.filter((outcome) => outcome.status === "modified" || outcome.status === "ejected");
  if (blocked.length > 0) {
    throw new ModuleInstallError(`${blocked.map((outcome) => `${outcome.id} (${outcome.status})`).join(", ")} must be upgraded first, but cannot be upgraded automatically`);
  }
}

export async function installModule(options: InstallModuleOptions): Promise<InstallModuleResult> {
  const { runtime, moduleId, definitions = MODULE_DEFINITIONS } = options;
  const first = await readAppConfig(runtime);
  if (first.kind !== "valid") throw new ModuleInstallError(first.kind === "missing" ? `${APP_CONFIG_PATH} does not exist; deliver the page scaffold first` : first.reason);
  const order = resolveInstallOrder({ definitions, requestedId: moduleId, installedIds: first.config.modules.map((module) => module.id) });
  if (!order.ok) throw new ModuleInstallError(order.reason);
  await refreshOutdatedRequirements({ runtime, definitions, order: order.order, installed: first.config.modules });
  const state = await readAppConfig(runtime);
  if (state.kind !== "valid") throw new ModuleInstallError(state.kind === "missing" ? `${APP_CONFIG_PATH} does not exist` : state.reason);
  const byId = new Map(definitions.map((definition) => [definition.manifest.id as string, definition]));
  const results = [];
  for (const id of order.order) {
    const definition = byId.get(id);
    if (!definition) throw new ModuleInstallError(`Unknown module "${id}"`);
    results.push(await installOne(runtime, definition));
  }
  if (results.length > 0) {
    const next = withRecords(state.config, results.map((result) => result.record));
    await runtime.writeFile(APP_CONFIG_PATH, formatConfigFile({ ...state.parts, value: next }));
  }
  const outcomes = results.flatMap((result) => result.outcomes);
  return {
    installed: order.order,
    written: outcomes.filter((outcome) => outcome.isWritten).map((outcome) => outcome.path).sort(),
    unchanged: outcomes.filter((outcome) => !outcome.isWritten).map((outcome) => outcome.path).sort(),
    skipped: results.flatMap((result) => result.skipped),
    dependenciesAdded: results.flatMap((result) => result.dependenciesAdded).sort(),
  };
}
