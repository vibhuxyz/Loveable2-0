import type { Runtime } from "@repo/agent-core";
import { APP_CONFIG_PATH, formatConfigFile } from "@repo/modules";
import { AppConfigSchema } from "@repo/ui-system/app-config";
import { z } from "zod";
import { readAppConfig } from "../module-project";
import { wrapUntrusted } from "../untrusted";
import { EJECTABLE_MODULE_IDS, EJECTABLE_SECTION_IDS } from "./ejectable";

const MAX_ID_CHARS = 60;

export const ejectArgs = z.strictObject({
  kind: z.enum(["module", "section"]),
  id: z.string().min(1).max(MAX_ID_CHARS),
});

type EjectInput = z.infer<typeof ejectArgs>;

function allowedIds(kind: EjectInput["kind"]): readonly string[] {
  return kind === "module" ? EJECTABLE_MODULE_IDS : EJECTABLE_SECTION_IDS;
}

function withEjected(ids: readonly string[], id: string): string[] {
  return [...new Set([...ids, id])].sort();
}

export async function ejectTool(args: EjectInput, runtime: Runtime): Promise<string> {
  const { kind, id } = args;
  if (!allowedIds(kind).includes(id)) {
    throw new Error(`Cannot eject ${kind} "${id}": choose one of ${allowedIds(kind).join(", ") || "(none)"}`);
  }
  const state = await readAppConfig(runtime);
  if (state.kind === "missing") throw new Error(`Cannot eject: ${APP_CONFIG_PATH} does not exist, so this is not a module project`);
  if (state.kind === "invalid") throw new Error(`Cannot eject: ${state.reason}`);
  const { moduleIds, sectionIds } = state.config.ejected;
  const isAlreadyEjected = (kind === "module" ? moduleIds : sectionIds).includes(id);
  if (isAlreadyEjected) return wrapUntrusted(`eject:${id}`, `${kind} ${id} is already ejected`);
  const ejected =
    kind === "module"
      ? { moduleIds: withEjected(moduleIds, id), sectionIds }
      : { moduleIds, sectionIds: withEjected(sectionIds, id) };
  const next = AppConfigSchema.parse({ ...state.config, ejected });
  await runtime.writeFile(APP_CONFIG_PATH, formatConfigFile({ ...state.parts, value: next }));
  return wrapUntrusted(`eject:${id}`, `ejected ${kind} ${id}: its code is now editable and Loveable2.0 will no longer update it`);
}
