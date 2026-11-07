import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { resolveSandboxRuntimeEnv } from "@repo/db";
import { createLogger } from "@repo/logger";
import { sessionWorktreePath } from "@repo/workspace";
import { INTEGRATION_GATEWAY_URL } from "./integrations";

const log = createLogger("agent-job");
const WORKSPACE_ENV_FILES = [".env.local", ".env"] as const;
const ENV_LINE_KEY = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/;

function keyOf(line: string): string | undefined {
  return ENV_LINE_KEY.exec(line)?.[1];
}

export function withoutPlatformKeys(contents: string, platformKeys: ReadonlySet<string>): { kept: string; removed: number } {
  const lines = contents.split("\n");
  const kept = lines.filter((line) => {
    const key = keyOf(line);
    return key === undefined || !platformKeys.has(key);
  });
  const removed = lines.length - kept.length;
  const hasContent = kept.some((line) => line.trim().length > 0);
  return { kept: hasContent ? kept.join("\n") : "", removed };
}

// Platform credentials (gateway token, managed provider keys, database URIs)
// reach a project's dev server through its process environment, never through
// a file inside the workspace: anything in the workspace is readable by the
// commands the model runs. Older sessions did write them to .env.local, so any
// platform-owned lines left there are removed; a user's own variables stay.
export async function keepPlatformEnvOutOfWorkspace(input: { projectId: string; worktreeSessionId: string }): Promise<void> {
  const vars = await resolveSandboxRuntimeEnv({ projectId: input.projectId, environment: "development", gatewayApiUrl: INTEGRATION_GATEWAY_URL });
  const platformKeys = new Set(Object.keys(vars));
  if (platformKeys.size === 0) return;
  const worktreeDir = sessionWorktreePath(input.projectId, input.worktreeSessionId);
  for (const name of WORKSPACE_ENV_FILES) {
    const file = path.join(worktreeDir, name);
    const contents = await readFile(file, "utf8").catch(() => undefined);
    if (contents === undefined) continue;
    const { kept, removed } = withoutPlatformKeys(contents, platformKeys);
    if (removed === 0) continue;
    if (kept === "") await rm(file, { force: true });
    else await writeFile(file, kept, { mode: 0o600 });
    log.info("removed platform credentials from a workspace env file", { projectId: input.projectId, file: name, removed });
  }
}
