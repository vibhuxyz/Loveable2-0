import type { Blueprint, Entity, Page } from "@repo/contracts";

const ENQUIRY: Entity = {
  name: "Enquiry",
  fields: ["name", "contact", "message"].map((name) => ({ name, type: "String", required: true, unique: false })),
  relations: [],
};
const LEAD_ENTITY = /^(?:enquir(?:y|ies)|inquir(?:y|ies)|leads?|contact(?:message|request|submission)s?)$/i;
const LEAD_FORM = /(?:contact|enquiry|inquiry|lead|quote)form/i;

export function enquiryEntities(blueprint: Blueprint): Entity[] {
  if (blueprint.design.business?.action !== "Fill an enquiry form") return [];
  return blueprint.entities.some((entity) => LEAD_ENTITY.test(entity.name)) ? [] : [ENQUIRY];
}

export function servicePages(blueprint: Blueprint): Page[] {
  const { pages, design, stack } = blueprint;
  const profile = design.business;
  if (!profile) return pages;
  const contact = pages.find((page) => page.route === "/contact") ?? pages.find((page) => page.route === "/");
  const wantsForm = profile.action === "Fill an enquiry form" && stack.db !== "none";
  const hasForm = pages.some((page) => page.components.some((name) => LEAD_FORM.test(name)));
  return pages.map((page) => {
    const sections = profile.presentation?.sections ?? [];
    const additions = page.route === "/" ? sections.filter((name) => !page.components.includes(name)) : [];
    if (page.route === "/" && profile.services.length && !page.components.some((name) => /service/i.test(name))) {
      additions.push("Services");
    }
    if (page === contact && wantsForm && !hasForm) additions.push("EnquiryForm");
    return additions.length ? { ...page, components: [...page.components, ...additions] } : page;
  });
}
