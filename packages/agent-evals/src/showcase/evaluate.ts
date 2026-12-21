import { BlueprintSchema } from "@repo/contracts";
import { buildContentPrompt, buildIntentPrompt, buildThemesPrompt, detectNeeds, discoveryCandidates, planBlueprint, resolveRequirements } from "@repo/planner";
import { planComposition } from "@repo/ui-system";
import type { Showcase } from "./cases";

function plannedSite(prompt: string) {
  const blueprint = BlueprintSchema.parse({
    blueprintVersion: 1,
    intent: { type: "new-app", domain: "other", complexity: "simple" },
    stack: { framework: "next", db: "none", orm: "none", auth: "authjs", styling: "tailwind" },
    theme: { preset: "minimal", primary: "#111827" },
    pages: [{ route: "/", purpose: "Home", components: ["Hero"] }],
  });
  return resolveRequirements({ blueprint, prompt, needs: detectNeeds(prompt) }).blueprint;
}

const UNWANTED = new Set(["ordering-mode", "payment-method", "image-choice", "design-choice"]);

export function evaluate(example: Showcase, prompt: string) {
  const blueprint = plannedSite(prompt);
  const profile = blueprint.design.business;
  const home = blueprint.pages.find((page) => page.route === "/");
  const prompts = [buildIntentPrompt(prompt), buildThemesPrompt({ prompt }), buildContentPrompt(prompt)];
  const tasks = planBlueprint(blueprint);
  const planned = tasks.ok ? tasks.value.blueprint : blueprint;
  const first = planned.pages.find((page) => page.route === "/");
  const composition = first && planComposition(first, planned.design);
  const questions = discoveryCandidates(prompt).map((entry) => entry.need);
  const checks = {
    category: profile?.industry === example.industry,
    section: home?.components.includes(example.section) === true,
    guidance: prompts.every((text) => text.includes(example.industry) && text.includes(example.safeguard)),
    intake: !questions.some((need) => UNWANTED.has(need)),
    storage: (blueprint.stack.db !== "none") === (example.id === "home-planning"),
    commerce: !blueprint.features.includes("payments") && !blueprint.pages.some((page) => /checkout|cart/.test(page.route)),
    tasks: tasks.ok,
    layout: composition?.sections.some((section) => section.purpose === example.purpose) === true
      && !composition.sections.some((section) => ["faq", "pricing", "product-showcase"].includes(section.purpose)),
    scope: !["personal", "event", "card"].includes(profile?.presentation?.format ?? "")
      || (planned.pages.length === 1 && !first?.components.some((name) => ["Carousel", "Modal"].includes(name))),
  };
  return {
    profile, checks, questions, type: blueprint.projectType, storage: blueprint.stack.db,
    taskCount: tasks.ok ? tasks.value.tasks.length : 0,
    sections: composition?.sections.map((section) => section.sectionId) ?? [],
    style: composition?.visualStrategy,
    pages: planned.pages.map(({ route, components }) => ({ route, components })),
  };
}
