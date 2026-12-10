import { DEFAULT_DESIGN_BLOCK, DEFAULT_LAYOUT_BLOCK, DEFAULT_RESPONSIVE_BLOCK, type Blueprint, type Page, type ProjectType } from "@repo/contracts";
import { describe, expect, it } from "bun:test";
import { applyComposition } from "../src";

function blueprintWith(pages: Page[], projectType: ProjectType): Blueprint {
  return {
    blueprintVersion: 1,
    intent: { type: "new-app", domain: "productivity", complexity: "simple", projectType },
    stack: { framework: "next", db: "mongodb", orm: "mongoose", auth: "custom", styling: "tailwind" },
    entities: [],
    pages,
    features: [],
    theme: { preset: "default", primary: "#111827" },
    design: DEFAULT_DESIGN_BLOCK,
    layout: DEFAULT_LAYOUT_BLOCK,
    responsive: DEFAULT_RESPONSIVE_BLOCK,
    projectType,
  };
}

function sectionIds(blueprint: Blueprint, route: string, projectType: ProjectType): string[] {
  const page = applyComposition(blueprint, projectType).pages.find((entry) => entry.route === route);
  return (page?.sections ?? []).map((section) => section.sectionId);
}

const TODO_PAGES: Page[] = [
  { route: "/", purpose: "Single todo list with optional account prompt", components: ["TodoList", "TodoForm"] },
  { route: "/sign-in", purpose: "Optional sign-in or account creation for syncing", components: ["AuthForm"] },
];

describe("tool home pages", () => {
  it("opens a todo app on its working screen instead of a marketing landing page", () => {
    const ids = sectionIds(blueprintWith(TODO_PAGES, "saas"), "/", "saas");
    expect(ids).toEqual(["app.workspace"]);
  });

  it("gives the sign-in page a form instead of a feature grid", () => {
    const ids = sectionIds(blueprintWith(TODO_PAGES, "saas"), "/sign-in", "saas");
    expect(ids).toEqual(["form.stack"]);
  });

  it("builds settings as a form and keeps the dialog for pages that ask for an upload", () => {
    const plain: Page[] = [{ route: "/settings", purpose: "Account and workspace settings", components: [] }];
    const upload: Page[] = [{ route: "/settings", purpose: "Settings with a logo upload", components: [] }];
    expect(sectionIds(blueprintWith(plain, "saas"), "/settings", "saas")).toEqual(["form.stack"]);
    expect(sectionIds(blueprintWith(upload, "saas"), "/settings", "saas")).toEqual(["modal.dialog"]);
  });

  it("keeps the landing page for a product marketing home", () => {
    const pages: Page[] = [{ route: "/", purpose: "Product marketing home for a task tracker", components: [] }];
    const ids = sectionIds(blueprintWith(pages, "saas"), "/", "saas");
    expect(ids).not.toContain("app.workspace");
    expect(ids.length).toBeGreaterThan(1);
  });

  it("keeps the landing page for site project types even when the home mentions a list", () => {
    const pages: Page[] = [{ route: "/", purpose: "Bakery home with a list of daily breads", components: [] }];
    const ids = sectionIds(blueprintWith(pages, "business-site"), "/", "business-site");
    expect(ids).not.toContain("app.workspace");
  });
});
