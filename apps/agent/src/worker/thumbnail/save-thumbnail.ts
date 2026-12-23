import { captureHomeShot } from "@repo/browser";
import { createLogger } from "@repo/logger";
import { projectThumbnailPath } from "@repo/workspace";
import { resolveProjectAppEnv } from "../integrations";

const log = createLogger("thumbnail");

export async function saveThumbnail(projectId: string, worktreeDir: string): Promise<void> {
  try {
    const appEnv = await resolveProjectAppEnv(projectId);
    await captureHomeShot({ workspaceDir: worktreeDir, filePath: projectThumbnailPath(projectId), appEnv });
  } catch (error) {
    log.warn("could not save the project thumbnail", { projectId, reason: error instanceof Error ? error.message : String(error) });
  }
}
