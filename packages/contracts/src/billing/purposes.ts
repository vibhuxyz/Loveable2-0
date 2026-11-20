export const CHARGE_PURPOSES = [
  "chat",
  "build_task",
  "intake_questions",
  "intake_reply",
  "prompt_enhance",
  "plan_preview",
  "theme",
  "planner",
  "handoff",
  "testing",
  "browser_repair",
  "visual_review",
] as const;

export type ChargePurpose = (typeof CHARGE_PURPOSES)[number];
