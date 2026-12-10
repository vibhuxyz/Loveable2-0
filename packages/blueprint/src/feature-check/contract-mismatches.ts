import { dirname } from "node:path";
import { endpointManifest } from "@repo/admin-crud";
import type { Runtime } from "@repo/agent-core";
import { createLogger } from "@repo/logger";
import { authSourceFor } from "../contract-task";
import type { TaskDetail } from "../load-task-detail";
import { checkFeatureContract, routeFileFor, scopedEndpoints } from "./check-contract";
import { existingFiles, readSources } from "./read-sources";
import type { ContractMismatch, SliceScope } from "./types";

const log = createLogger("feature-check");

type ContractTask = Pick<TaskDetail, "entities" | "features" | "isModuleBuild">;

function uiPathsFrom(scope: SliceScope, existing: ReadonlySet<string>): string[] {
  const explicit = scope.uiFiles.filter((file) => existing.has(file));
  const underDirs = [...existing].filter((file) => scope.uiDirs.some((directory) => file.startsWith(`${directory}/`)));
  return [...explicit, ...underDirs];
}

export async function contractMismatches(task: ContractTask, runtime: Runtime, scope: SliceScope): Promise<ContractMismatch[]> {
  const endpoints = endpointManifest(task.entities, { auth: authSourceFor(task.features, task.isModuleBuild) });
  const routeFiles = scopedEndpoints(endpoints, scope.apiPrefixes).map((endpoint) => routeFileFor(endpoint.path));
  const directories = [...scope.apiPrefixes.map((prefix) => `src/app${prefix}`), ...scope.uiFiles.map((file) => dirname(file)), ...scope.uiDirs];
  const existing = await existingFiles(runtime, directories);
  const [routes, ui] = await Promise.all([
    readSources(runtime, routeFiles.filter((file) => existing.has(file))),
    readSources(runtime, uiPathsFrom(scope, existing)),
  ]);
  const skipped = [...routes.skipped, ...ui.skipped];
  if (skipped.length > 0) log.warn("feature check skipped files", { skipped });
  return checkFeatureContract({
    endpoints,
    apiPrefixes: scope.apiPrefixes,
    routeSources: new Map(routeFiles.map((file) => [file, routes.sources.get(file)])),
    uiSources: ui.sources,
  });
}
