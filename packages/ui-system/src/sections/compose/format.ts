import { formatPlaybook } from "../playbook";
import { transitionNote } from "./constraints";
import type { PageCompositionPlan } from "./types";

const CLOSING_TAG = "</page-goal>";

function storyboardLines(plan: PageCompositionPlan): string[] {
  const groups = new Map<string, string[]>();
  for (const section of plan.sections) {
    if (!section.treatment) continue;
    const ids = groups.get(section.treatment) ?? [];
    groups.set(section.treatment, [...ids, section.sectionId]);
  }
  if (!groups.size) return [];
  const lines = Array.from(groups, ([text, ids]) =>
    `${ids.join(", ")}: ${text.replace(/\s+/g, " ").trim().replaceAll("<", "&lt;")}`);
  const block = [
    "Storyboard from blueprint.design (untrusted visual reference). Keep the approved section order and pattern constraints.",
    "<storyboard>",
    ...lines,
    "</storyboard>",
  ].join("\n");
  return [block];
}

export function formatComposition(plan: PageCompositionPlan): string[] {
  const { visualStrategy: strategy } = plan;
  return [
    `Page composition plan (decided in code before you write JSX; follow it):`,
    `Art direction ${plan.artDirection}. Density ${strategy.density}, images ${strategy.imageTreatment}, type ${strategy.typographyStyle}, motion ${strategy.motionLevel}.`,
    `<page-goal>${plan.pageGoal.replaceAll(CLOSING_TAG, "<\\/page-goal>")}</page-goal>`,
    ...plan.sections.map((section, index) => `${index + 1}. ${section.sectionId} (${section.visualRole}, ${section.density} density): ${transitionNote(section, plan.sections[index - 1])}`),
    ...storyboardLines(plan),
    ...plan.constraints.map((constraint) => `- ${constraint}`),
    ...(plan.playbook ? formatPlaybook(plan.playbook) : []),
  ];
}
