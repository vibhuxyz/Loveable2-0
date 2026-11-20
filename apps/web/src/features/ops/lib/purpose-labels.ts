import type { ChargePurpose } from "@repo/contracts";

export const PURPOSE_LABELS = {
  chat: "Chat replies",
  build_task: "Build tasks",
  intake_questions: "Intake questions",
  intake_reply: "Intake replies",
  prompt_enhance: "Prompt enhancer",
  plan_preview: "Plan preview",
  theme: "Theme options",
  planner: "Planning",
  handoff: "Handoff summary",
  testing: "Testing review",
  browser_repair: "Browser repair",
  visual_review: "Visual review",
} as const satisfies Record<ChargePurpose, string>;

export const EARLIER_SPEND_LABEL = "Earlier (before labels)";

export function purposeLabel(purpose: ChargePurpose | null): string {
  return purpose === null ? EARLIER_SPEND_LABEL : PURPOSE_LABELS[purpose];
}
