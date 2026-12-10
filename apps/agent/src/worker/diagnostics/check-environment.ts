import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Tool } from "@repo/agent-core";
import { NoDiagnosticArgsSchema } from "@repo/contracts";
import { envEntries } from "../workspace-revision";
import { envPresence, requiredKeys } from "./env-presence";

const EXAMPLE_FILE = ".env.example";
const LOCAL_ENV_FILES = [".env", ".env.local", ".env.development", ".env.development.local"] as const;

function isNotFound(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

async function readOptional(file: string): Promise<string> {
  try {
    return await readFile(file, "utf8");
  } catch (error) {
    if (isNotFound(error)) return "";
    throw error;
  }
}

export function createCheckEnvironmentTool(worktreeDir: string, appEnv: Readonly<Record<string, string>>): Tool {
  return {
    name: "check_environment",
    description: "List which environment variables the app expects (from .env.example) are present or missing. Values are never shown.",
    args: NoDiagnosticArgsSchema,
    executionMode: "parallel",
    async execute() {
      const [example, ...locals] = await Promise.all([EXAMPLE_FILE, ...LOCAL_ENV_FILES].map((name) => readOptional(path.join(worktreeDir, name))));
      const available = new Set([...Object.keys(appEnv), ...locals.flatMap((text) => [...envEntries(text).keys()])]);
      const presence = envPresence(requiredKeys(example ?? ""), available);
      if (presence.present.length + presence.missing.length === 0) return "The app has no .env.example, so no required variables are declared.";
      return [`present: ${presence.present.join(", ") || "(none)"}`, `missing: ${presence.missing.join(", ") || "(none)"}`].join("\n");
    },
  };
}
