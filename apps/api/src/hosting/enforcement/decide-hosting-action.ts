import { isOverPageViewLimit, type PlanId } from "@repo/contracts";
import type { Project } from "@repo/db";

export type HostingAction = "pause" | "resume" | "none";

export function decideHostingAction(input: {
  state: Project["hostingState"];
  pageViews: number;
  plan: PlanId;
}): HostingAction {
  const isOver = isOverPageViewLimit(input.pageViews, input.plan);
  if (isOver && input.state === "ACTIVE") return "pause";
  if (!isOver && input.state === "PAUSED_QUOTA") return "resume";
  return "none";
}
