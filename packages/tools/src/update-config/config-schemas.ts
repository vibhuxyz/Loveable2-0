import { classifyAppPath, findModuleSettingsSchema, type ModuleDefinition } from "@repo/modules";
import { AppConfigSchema } from "@repo/ui-system/app-config";
import { PageConfigSchema } from "@repo/ui-system/page-config";
import { ThemeConfigSchema } from "@repo/ui-system/theme-config";
import type { z } from "zod";
import { INSTALLED_MODULES } from "./installed-modules";

const PROTECTED_APP_CONFIG_KEYS: readonly string[] = ["ejected"];

export function configSchemaFor(
  file: string,
  definitions: readonly ModuleDefinition[] = INSTALLED_MODULES,
): z.ZodType | undefined {
  const layer = classifyAppPath(file);
  switch (layer.layer) {
    case "page-config":
      return PageConfigSchema;
    case "app-config":
      return AppConfigSchema;
    case "theme-config":
      return ThemeConfigSchema;
    case "module-config":
      return findModuleSettingsSchema(definitions, layer.moduleId);
    default:
      return undefined;
  }
}

export function protectedKeysFor(file: string): readonly string[] {
  return classifyAppPath(file).layer === "app-config" ? PROTECTED_APP_CONFIG_KEYS : [];
}
