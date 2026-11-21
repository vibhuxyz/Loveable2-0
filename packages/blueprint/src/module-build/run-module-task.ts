import type { Runtime } from "@repo/agent-core";
import { MODULE_PROJECT_MARKER_PATH } from "@repo/modules";
import type { GeneratedAttempt } from "orchestrator";
import { pageRouteOf } from "../asset-hints";
import type { TaskDetail } from "../load-task-detail";
import { installModule } from "../modules-install";
import { deliverPageScaffold } from "../patterns";
import { fileExists } from "../patterns/file-exists";
import { runModuleAgent, type ModuleAgentOptions } from "./agent";
import { DEFAULT_SITE_NAME, HOME_ROUTE, MODULES_BY_TASK_TYPE, PACKAGE_MANIFEST_PATH } from "./constants";
import { defaultHomePage } from "./home-page";
import { buildModuleTaskPrompt } from "./prompt";

type InstallableType = keyof typeof MODULES_BY_TASK_TYPE;

function isInstallable(type: string): type is InstallableType {
  return type in MODULES_BY_TASK_TYPE;
}

function failed(error: string): GeneratedAttempt {
  return { kind: "failed", costCredits: 0, error };
}

async function deliverScaffold(task: TaskDetail, runtime: Runtime): Promise<GeneratedAttempt> {
  const projectTree = await runtime.listDir(".");
  await deliverPageScaffold(defaultHomePage(task), { runtime, projectTree, siteName: DEFAULT_SITE_NAME });
  return { kind: "completed", costCredits: 0 };
}

async function installAll(type: InstallableType, runtime: Runtime): Promise<string[]> {
  const written = new Set<string>();
  for (const moduleId of MODULES_BY_TASK_TYPE[type]) {
    const result = await installModule({ runtime, moduleId });
    result.written.forEach((path) => written.add(path));
  }
  written.delete(PACKAGE_MANIFEST_PATH);
  return [...written].sort();
}

async function installAndConfigure(task: TaskDetail, type: InstallableType, options: ModuleAgentOptions): Promise<GeneratedAttempt> {
  const writtenByInstall = await installAll(type, options.runtime);
  const configured = await runModuleAgent(options, buildModuleTaskPrompt(task, type));
  if (configured.kind !== "completed") return configured;
  return { ...configured, writtenPaths: [...new Set([...writtenByInstall, ...(configured.writtenPaths ?? [])])].sort() };
}

function isHomePageTask(task: TaskDetail): boolean {
  return task.type.toLowerCase() === "page" && pageRouteOf(task.title) === HOME_ROUTE;
}

export async function runModuleTask(task: TaskDetail, options: ModuleAgentOptions): Promise<GeneratedAttempt | undefined> {
  const type = task.type.toLowerCase().replaceAll("_", "-");
  if (type === "scaffold") return deliverScaffold(task, options.runtime);
  const isModuleType = isInstallable(type);
  if (!isModuleType && !isHomePageTask(task)) return undefined;
  if (!(await fileExists(options.runtime, MODULE_PROJECT_MARKER_PATH))) {
    return failed(`The page scaffold has not been delivered, so the ${type} task cannot use prebuilt modules`);
  }
  if (isModuleType) return installAndConfigure(task, type, options);
  return runModuleAgent(options, buildModuleTaskPrompt(task, "page"));
}
