import type { Runtime } from "@repo/agent-core";
import { APP_CONFIG_PATH, NOTHING_EJECTED, parseConfigFile, type ConfigFileParts, type EjectedLayers } from "@repo/modules";
import { AppConfigSchema, type AppConfig } from "@repo/ui-system/app-config";
import { isNotFoundError } from "./is-not-found";

export type AppConfigState =
  | { kind: "missing" }
  | { kind: "invalid"; reason: string }
  | { kind: "valid"; parts: ConfigFileParts; config: AppConfig };

export async function readAppConfig(runtime: Runtime): Promise<AppConfigState> {
  let source: string;
  try {
    source = await runtime.readFile(APP_CONFIG_PATH);
  } catch (error) {
    if (isNotFoundError(error)) return { kind: "missing" };
    throw error;
  }
  const parsed = parseConfigFile(source);
  if (!parsed.ok) return { kind: "invalid", reason: `${APP_CONFIG_PATH} ${parsed.reason}` };
  const config = AppConfigSchema.safeParse(parsed.parts.value);
  if (!config.success) return { kind: "invalid", reason: `${APP_CONFIG_PATH} does not match its schema` };
  return { kind: "valid", parts: parsed.parts, config: config.data };
}

export async function loadEjectedLayers(runtime: Runtime): Promise<EjectedLayers> {
  const state = await readAppConfig(runtime);
  return state.kind === "valid" ? state.config.ejected : NOTHING_EJECTED;
}
