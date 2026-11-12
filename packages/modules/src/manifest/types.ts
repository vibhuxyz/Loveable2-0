import type { z } from "zod";
import type { ModuleIdSchema, ModuleManifestSchema, ModuleProvidesSchema } from "./schema";

export type ModuleId = z.infer<typeof ModuleIdSchema>;
export type ModuleProvides = z.infer<typeof ModuleProvidesSchema>;
export type ModuleManifest = z.infer<typeof ModuleManifestSchema>;
