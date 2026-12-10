import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

function parseManifest(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
}

function scriptsOf(manifest: unknown): unknown {
  return typeof manifest === "object" && manifest !== null && "scripts" in manifest ? manifest.scripts : undefined;
}

export function hasScript(cwd: string, script: string): boolean {
  const manifestPath = join(cwd, "package.json");
  if (!existsSync(manifestPath)) return false;
  const scripts = scriptsOf(parseManifest(readFileSync(manifestPath, "utf8")));
  return typeof scripts === "object" && scripts !== null && typeof (scripts as Record<string, unknown>)[script] === "string";
}
