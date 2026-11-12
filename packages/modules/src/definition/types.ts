import type { z } from "zod";
import type { ModuleManifest } from "../manifest";

export interface ModuleDefinition {
  readonly manifest: ModuleManifest;
  readonly settingsSchema: z.ZodType;
  readonly hooksTypeName: string;
  readonly dependencies: Readonly<Record<string, string>>;
}
