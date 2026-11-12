import type { z } from "zod";
import type { ModuleDefinition } from "./types";

export function findModuleSettingsSchema(
  definitions: readonly ModuleDefinition[],
  moduleId: string,
): z.ZodType | undefined {
  return definitions.find((definition) => definition.manifest.id === moduleId)?.settingsSchema;
}
