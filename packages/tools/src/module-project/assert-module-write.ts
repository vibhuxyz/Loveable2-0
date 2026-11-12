import type { Runtime } from "@repo/agent-core";
import { MODULE_PROJECT_MARKER_PATH, NOTHING_EJECTED, decideAgentWrite } from "@repo/modules";
import { loadEjectedLayers } from "./app-config-file";
import { isNotFoundError } from "./is-not-found";

async function isModuleProject(runtime: Runtime): Promise<boolean> {
  try {
    await runtime.readFile(MODULE_PROJECT_MARKER_PATH);
    return true;
  } catch (error) {
    if (isNotFoundError(error)) return false;
    throw error;
  }
}

export async function assertModuleWriteAllowed(path: string, runtime: Runtime): Promise<void> {
  const firstDecision = decideAgentWrite({ path, channel: "file-tool", ejected: NOTHING_EJECTED });
  if (firstDecision.allowed) return;
  if (!(await isModuleProject(runtime))) return;
  const ejected = await loadEjectedLayers(runtime);
  const finalDecision = decideAgentWrite({ path, channel: "file-tool", ejected });
  if (!finalDecision.allowed) throw new Error(finalDecision.reason);
}
