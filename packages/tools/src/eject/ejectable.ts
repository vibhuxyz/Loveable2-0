import { MODULE_IDS } from "@repo/modules";
import { PATTERNS } from "@repo/ui-system";

const INFRASTRUCTURE_DIRS: ReadonlySet<string> = new Set(["shared", "page", "effects"]);

export const EJECTABLE_MODULE_IDS: readonly string[] = MODULE_IDS.filter((id) => id !== "sections");

export const EJECTABLE_SECTION_IDS: readonly string[] = [
  ...new Set(PATTERNS.map((pattern) => pattern.file.split("/")[0] ?? "")),
]
  .filter((dir) => dir !== "" && !INFRASTRUCTURE_DIRS.has(dir))
  .sort();
