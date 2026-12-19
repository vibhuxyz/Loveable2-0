import { prisma } from "@repo/db";
import { log } from "../../log";
import { pauseVercelProject, unpauseVercelProject, type VercelCredentials } from "../../vercel";
import type { HostingAction } from "./decide-hosting-action";

export interface EnforcedSite {
  readonly id: string;
  readonly vercelProjectId: string;
}

const TRANSITIONS = {
  pause: { from: "ACTIVE", to: "PAUSED_QUOTA", call: pauseVercelProject },
  resume: { from: "PAUSED_QUOTA", to: "ACTIVE", call: unpauseVercelProject },
} as const;

export async function applyHostingAction(
  credentials: VercelCredentials,
  site: EnforcedSite,
  action: Exclude<HostingAction, "none">,
): Promise<boolean> {
  const transition = TRANSITIONS[action];
  const result = await transition.call(credentials, site.vercelProjectId);
  if (!result.ok) {
    log.error("hosting quota action failed", { projectId: site.id, action, message: result.message });
    return false;
  }
  const updated = await prisma.project.updateMany({
    where: { id: site.id, hostingState: transition.from },
    data: { hostingState: transition.to },
  });
  log.info("hosting quota action applied", { projectId: site.id, action, changed: updated.count });
  return true;
}
