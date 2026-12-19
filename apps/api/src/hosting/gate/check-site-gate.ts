import { prisma, type Project } from "@repo/db";
import { decideSiteGate } from "./decide-site-gate";
import type { SiteGateDecision } from "./types";

type GateProject = Pick<Project, "userId" | "hostingMode" | "vercelProjectId">;

export async function checkSiteGate(project: GateProject): Promise<SiteGateDecision> {
  if (project.hostingMode === "BYO" || project.vercelProjectId) return { ok: true };
  const [user, siteCount] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: project.userId }, select: { plan: true } }),
    prisma.project.count({
      where: { userId: project.userId, hostingMode: "PLATFORM", vercelProjectId: { not: null } },
    }),
  ]);
  return decideSiteGate({ hostingMode: project.hostingMode, hasSite: false, siteCount, plan: user.plan });
}
