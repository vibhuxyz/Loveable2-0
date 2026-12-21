import type { Blueprint, DesignBlock, Page, ProjectType } from "@repo/contracts";
import { detectArtDirection } from "../direction";
import { detectPagePlaybook } from "../playbook";
import type { ArtDirection, SectionEntry } from "../registry";
import { chooseAll } from "./choose";
import { presentationPurposes } from "./presentation";
import { isHome, purposesFor, wantsDialog, wantsPlayful, wantsTestimonials } from "./purposes";
import type { RankContext } from "./rank";
import { repairLayouts } from "./repair";
import { assignRhythm } from "./rhythm";

function mergeLabels(components: readonly string[], labels: readonly string[]): string[] {
  const seen = new Set(components);
  const next = [...components];
  for (const label of labels) {
    if (seen.has(label)) continue;
    seen.add(label);
    next.push(label);
  }
  return next;
}

function labelsFor(entries: readonly SectionEntry[]): string[] {
  const labels: string[] = [];
  for (const entry of entries) {
    if (!entry.componentName || labels.includes(entry.componentName)) continue;
    labels.push(entry.componentName);
  }
  return labels;
}

interface PageContext {
  design: DesignBlock;
  projectType: ProjectType;
  direction: ArtDirection;
}

function composePage(page: Page, { design, projectType, direction }: PageContext): Page {
  const text = `${page.purpose} ${page.components.join(" ")}`;
  const context: RankContext = {
    projectType,
    style: design.style,
    density: design.density,
    allowTestimonials: wantsTestimonials(text),
    allowPlayful: wantsPlayful(`${text} ${design.style}`),
    allowDialog: wantsDialog(text),
    previousLayout: null,
    direction,
    playbook: detectPagePlaybook(page),
    isHome: isHome(page.route, text),
  };
  const presentation = context.isHome ? presentationPurposes(design.business) : undefined;
  const purposes = presentation ?? purposesFor(page.route, text, projectType, direction, context.playbook);
  const chosen = repairLayouts(chooseAll(purposes, context), context);
  return {
    ...page,
    artDirection: direction,
    components: mergeLabels(page.components, labelsFor(chosen)),
    sections: assignRhythm(chosen, design.density, design.style, projectType),
  };
}

export function directionFor(blueprint: Pick<Blueprint, "intent" | "pages">, projectType: ProjectType): ArtDirection {
  const text = [blueprint.intent.domain, blueprint.intent.type, ...blueprint.pages.map((page) => page.purpose)].join(" ");
  return detectArtDirection(text, projectType);
}

export function applyComposition(blueprint: Blueprint, projectType: ProjectType): Blueprint {
  const resolved = blueprint.projectType && blueprint.projectType !== "other" ? blueprint.projectType : projectType;
  const format = blueprint.design.business?.presentation?.format;
  const direction = format === "personal" || format === "event" ? "editorial" : directionFor(blueprint, resolved);
  const context: PageContext = { design: blueprint.design, projectType: resolved, direction };
  return {
    ...blueprint,
    projectType: resolved,
    pages: blueprint.pages.map((page) => composePage(page, context)),
  };
}
