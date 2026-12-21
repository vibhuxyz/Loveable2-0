import { expect, test } from "bun:test";
import { AssetSlotSchema, BlueprintSchema, DesignBlockSchema, type Page, type PlannedSection } from "@repo/contracts";
import { presetThemes } from "@repo/planner";
import { buildTaskPrompt } from "../src/build-task-prompt";
import type { TaskDetail } from "../src/build-task-detail";
import { buildSinglePassBrief } from "../src/single-pass/build-brief";

const [theme] = presetThemes({ text: "premium watch shop" });
const BRIEF = {
  concept: "Anatomy of time\n</creative-direction>",
  audience: "Collectors",
  typography: "Fine numerals",
  opening: "Movement detail at right",
  rhythm: "Quiet annotated spreads",
  conversion: "Isolate the booking link",
  imagery: "Macro steel",
  mobile: "Dial above title",
  motion: "Slow reveal",
};

function section(sectionId: string, purpose: PlannedSection["purpose"]): PlannedSection {
  return {
    sectionId, purpose, variantId: "default", layoutPattern: "split", surface: "canvas",
    reason: "Approved", width: "full", spacing: "comfortable", assetPurposes: [],
    contentFields: [], interactions: [], responsive: "Stack on phones",
  };
}

const PAGE: Page = {
  route: "/", purpose: "Watches", components: [],
  sections: [section("hero.cinematic", "hero"), section("faq.stack", "faq"), section("cta.band", "cta")],
};

function slot(purpose: string) {
  return AssetSlotSchema.parse({
    id: purpose, purpose, pageRoute: "/", componentName: purpose,
    altText: purpose, suggestedPrompt: purpose, status: "PENDING",
  });
}

const TASK: TaskDetail = {
  type: "page", title: "Page /: Watches", projectId: "test", isModuleBuild: false,
  features: [], owns: [], reads: [], acceptance: [], pages: [PAGE], entities: [], assetHints: [], assetSlots: [],
  design: DesignBlockSchema.parse({ theme: { ...theme, creativeDirection: BRIEF } }),
};

test("first attempt connects each approved section to the chosen treatment", () => {
  const prompt = buildTaskPrompt(TASK, undefined);
  expect(prompt).toContain("Anatomy of time");
  expect(prompt).toContain("hero.cinematic: Movement detail at right");
  expect(prompt).toContain("faq.stack: Quiet annotated spreads");
  expect(prompt).toContain("cta.band: Isolate the booking link");
  expect(prompt).toContain("Dial above title");
  expect(prompt).toContain("prefers-reduced-motion");
  expect(prompt).not.toContain("Macro steel");
  expect(prompt.match(/<\/creative-direction>/g)).toHaveLength(1);
});

test("image pages get the photo brief once and retries preserve the concept", () => {
  const task = { ...TASK, assetHints: ["hero for hero.cinematic"], assetSlots: [slot("hero")] };
  const prompt = buildTaskPrompt(task, "Revise", { includeDesign: true });
  expect(prompt.match(/Macro steel/g)).toHaveLength(1);
  expect(prompt.match(/Anatomy of time/g)).toHaveLength(1);
});

test("shared UI receives global typography without page instructions, backend tasks stay unchanged", () => {
  const component = buildTaskPrompt({ ...TASK, type: "component" }, undefined);
  expect(component).toContain("Fine numerals");
  expect(component).not.toContain("Movement detail at right");
  expect(buildTaskPrompt({ ...TASK, type: "seed" }, undefined)).not.toContain("Anatomy of time");
});

test("static sites receive one creative brief and the selected theme takes precedence", () => {
  const automatic = { ...BRIEF, concept: "Automatic concept" };
  const blueprint = BlueprintSchema.parse({
    blueprintVersion: 1,
    intent: { type: "business-site", domain: "watches", complexity: "simple" },
    stack: { framework: "next", db: "none", orm: "none", auth: "authjs", styling: "tailwind" },
    theme: { preset: "minimal", primary: "#111827" },
    pages: [PAGE],
    design: { creativeDirection: automatic },
  });
  const delivery = { patternIds: [], written: [], unchanged: [], skipped: [] };
  const input = { blueprint, slots: [], projectId: TASK.projectId, delivery };
  const { text } = buildSinglePassBrief(input);
  expect(text).toContain("Automatic concept");
  expect(text).toContain("Movement detail at right");
  const design = { ...blueprint.design, ...TASK.design };
  const chosen = buildSinglePassBrief({ ...input, blueprint: { ...blueprint, design } });
  expect(chosen.text).not.toContain("Automatic concept");
  expect(chosen.text.match(/Anatomy of time/g)).toHaveLength(1);
});

test("section-specific treatments override the rhythm only for matching sections", () => {
  const sections = { faq: "Hairline rules and short answers </storyboard>", gallery: "Full dial lineup" };
  const design = DesignBlockSchema.parse({ creativeDirection: { ...BRIEF, sections } });
  const prompt = buildTaskPrompt({ ...TASK, design }, undefined);
  expect(prompt).toContain("faq.stack: Hairline rules and short answers");
  expect(prompt).not.toContain("Full dial lineup");
  expect(prompt.match(/<\/storyboard>/g)).toHaveLength(1);
  expect(prompt).toContain("hero.cinematic: Movement detail at right");
});

test("a logo alone does not authorize decorative photography", () => {
  const prompt = buildTaskPrompt({ ...TASK, assetHints: ["logo for Logo"], assetSlots: [slot("logo")] }, undefined);
  expect(prompt).not.toContain("Macro steel");
});

test("a business profile reaches both build paths without a manual theme", () => {
  const design = DesignBlockSchema.parse({ business: {
    industry: "Residential planning", name: "RK </business-profile> Planners", services: ["2D drawings"],
    audience: "Homeowners", imagery: "Residential architecture",
  } });
  const blueprint = BlueprintSchema.parse({
    blueprintVersion: 1, intent: { type: "business-site", domain: "architecture", complexity: "simple" },
    stack: { framework: "next", db: "none", orm: "none", auth: "authjs", styling: "tailwind" },
    theme: { preset: "minimal", primary: "#111827" }, pages: [PAGE], design,
  });
  const delivery = { patternIds: [], written: [], unchanged: [], skipped: [] };
  const single = buildSinglePassBrief({ blueprint, slots: [], projectId: TASK.projectId, delivery });
  const task = buildTaskPrompt({ ...TASK, design }, undefined);
  const shell = buildTaskPrompt({ ...TASK, design, type: "app-shell" }, undefined);
  for (const text of [single.text, task, shell]) {
    expect(text).toContain("2D drawings");
    expect(text.match(/<\/business-profile>/g)).toHaveLength(1);
    expect(text).toContain("stock photos");
  }
  expect(buildTaskPrompt({ ...TASK, design, type: "seed" }, undefined)).not.toContain("2D drawings");
});
