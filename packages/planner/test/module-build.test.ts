import { describe, expect, it } from "bun:test";
import { DEFAULT_DESIGN_BLOCK, DEFAULT_LAYOUT_BLOCK, DEFAULT_RESPONSIVE_BLOCK } from "@repo/contracts";
import { compileTasks, compileTasksWithReport, createWriteFence, planBlueprint } from "../src";

const BLUEPRINT = {
  blueprintVersion: 1,
  intent: { type: "marketplace", domain: "shop", complexity: "medium" as const },
  stack: { framework: "next" as const, db: "postgres" as const, orm: "prisma" as const, auth: "authjs" as const, styling: "tailwind" as const },
  entities: [{ name: "Product", fields: [{ name: "name", type: "String" as const, required: true, unique: false }], relations: [] }],
  pages: [
    { route: "/", purpose: "browse products", components: [] },
    { route: "/about", purpose: "about the shop", components: [] },
  ],
  features: ["auth", "payments"],
  theme: { preset: "clean-modern", primary: "#e23744" },
  design: DEFAULT_DESIGN_BLOCK,
  layout: DEFAULT_LAYOUT_BLOCK,
  responsive: DEFAULT_RESPONSIVE_BLOCK,
};

const byId = (tasks: ReturnType<typeof compileTasks>, id: string) => tasks.find((task) => task.id === id);

describe("module build ownership", () => {
  it("leaves tasks unchanged unless module build is on", () => {
    expect(compileTasks(BLUEPRINT)).toEqual(compileTasks(BLUEPRINT, { isModuleBuild: false }));
    expect(byId(compileTasks(BLUEPRINT), "auth")?.owns).toContain("src/auth/**");
  });

  it("lets the auth and payment tasks write module files, and reads the theme settings the scaffold writes so the scaffold runs first", () => {
    const tasks = compileTasks(BLUEPRINT, { isModuleBuild: true });
    const auth = byId(tasks, "auth");
    const fence = createWriteFence(auth?.owns ?? []);
    expect(fence.check("src/modules/auth/core/session.ts").allowed).toBe(true);
    expect(fence.check("src/app/api/auth/sign-in/route.ts").allowed).toBe(true);
    expect(fence.check("src/app/page.tsx").allowed).toBe(false);
    expect(auth?.reads).toContain("src/theme.config.ts");
    expect(byId(tasks, "scaffold")?.owns).toContain("src/app.config.ts");
    expect(createWriteFence(byId(tasks, "payments")?.owns ?? []).check("src/modules/payments/config.ts").allowed).toBe(true);
  });

  it("makes the home page task own only its page settings file", () => {
    const tasks = compileTasks(BLUEPRINT, { isModuleBuild: true });
    expect(byId(tasks, "page-home")?.owns).toEqual(["src/page-configs/home.page.ts"]);
    expect(byId(tasks, "page-about")?.owns).toContain("src/app/about/page.tsx");
  });

  it("runs the seed task after the module tasks, so it never verifies a half-installed auth module", () => {
    const entities = [{ name: "Product", fields: [{ name: "name", type: "String" as const, required: true, unique: false }], relations: [] }];
    const planned = planBlueprint({ ...BLUEPRINT, entities }, undefined, undefined, { isModuleBuild: true });
    if (!planned.ok) throw new Error(planned.issues.map((issue) => issue.message).join("; "));
    expect(byId(planned.value.tasks, "seed")?.reads).toContain("src/modules/auth/**");
    expect(planned.value.graph.dependsOn.get("seed")).toContain("auth");
    const flagOff = planBlueprint({ ...BLUEPRINT, entities });
    expect(flagOff.ok && byId(flagOff.value.tasks, "seed")?.reads).not.toContain("src/modules/auth/**");
  });

  it("still produces a valid plan", () => {
    const planned = planBlueprint(BLUEPRINT, undefined, undefined, { isModuleBuild: true });
    expect(planned.ok).toBe(true);
  });

  it("drops page tasks for routes the installed modules already provide", () => {
    const pages = ["/", "/products", "/sign-up", "/sign-in", "/admin", "/admin/products/new"].map((route) => ({ route, purpose: `the ${route} page`, components: [] }));
    const requirements = [{ id: "req-admin", area: "admin" as const, level: "required" as const, reason: "needs an admin", acceptance: [] }];
    const tasks = compileTasks({ ...BLUEPRINT, pages, requirements }, { isModuleBuild: true });
    const pageTitles = tasks.filter((task) => task.type === "page").map((task) => task.title.split(":")[0]);
    expect(pageTitles).toEqual(["Page /", "Page /products", "Page /admin"]);
    expect(compileTasks({ ...BLUEPRINT, pages, requirements }).filter((task) => task.type === "page")).toHaveLength(6);
  });

  it("lets the /admin page task own only the admin home file", () => {
    const pages = ["/admin", "/admin/products"].map((route) => ({ route, purpose: `the ${route} page`, components: [] }));
    const requirements = [{ id: "req-admin", area: "admin" as const, level: "required" as const, reason: "needs an admin", acceptance: [] }];
    const tasks = compileTasks({ ...BLUEPRINT, pages, requirements }, { isModuleBuild: true });
    const adminHome = tasks.find((task) => task.title.startsWith("Page /admin"));
    expect(adminHome?.owns.filter((path) => path.startsWith("src/app/admin"))).toEqual(["src/app/admin/page.tsx", "src/app/admin/loading.tsx"]);
  });

  it("reports every page task it drops, with the files and the reason", () => {
    const pages = ["/", "/sign-up", "/admin/category"].map((route) => ({ route, purpose: `the ${route} page`, components: [] }));
    const requirements = [{ id: "req-admin", area: "admin" as const, level: "required" as const, reason: "needs an admin", acceptance: [] }];
    const { tasks, droppedPages } = compileTasksWithReport({ ...BLUEPRINT, pages, requirements }, { isModuleBuild: true });
    expect(droppedPages.map((page) => page.title.split(":")[0])).toEqual(["Page /sign-up", "Page /admin/category"]);
    expect(droppedPages[0]?.files).toContain("src/app/sign-up/page.tsx");
    expect(droppedPages[0]?.reason).toContain("module already provides");
    expect(tasks.some((task) => task.title.startsWith("Page /sign-up"))).toBe(false);
    expect(compileTasksWithReport({ ...BLUEPRINT, pages, requirements }).droppedPages).toEqual([]);
  });

  it("carries the dropped pages on the plan", () => {
    const pages = ["/", "/sign-in"].map((route) => ({ route, purpose: `the ${route} page`, components: [] }));
    const planned = planBlueprint({ ...BLUEPRINT, pages }, undefined, undefined, { isModuleBuild: true });
    expect(planned.ok && planned.value.droppedPages.map((page) => page.files)).toEqual([["src/app/sign-in/page.tsx", "src/app/sign-in/loading.tsx"]]);
  });

  it("keeps admin and sign-in page tasks when no module provides them", () => {
    const pages = ["/", "/admin", "/sign-in"].map((route) => ({ route, purpose: `the ${route} page`, components: [] }));
    const tasks = compileTasks({ ...BLUEPRINT, features: [], pages }, { isModuleBuild: true });
    expect(tasks.filter((task) => task.type === "page")).toHaveLength(3);
  });

  it("makes every other task run after the scaffold, so no task verifies alongside it", () => {
    const requirements = ["seo", "testing", "security", "media", "admin"].map((area) => ({
      id: `req-${area}`,
      area,
      level: "required" as const,
      reason: `the app needs ${area}`,
      acceptance: [],
    }));
    const planned = planBlueprint({ ...BLUEPRINT, requirements }, undefined, undefined, { isModuleBuild: true });
    if (!planned.ok) throw new Error(planned.issues.map((issue) => issue.message).join("; "));
    expect(planned.value.tasks.some((task) => task.type === "seo")).toBe(true);
    const { dependsOn } = planned.value.graph;
    const reachesScaffold = (id: string, seen = new Set<string>()): boolean => {
      if (id === "scaffold") return true;
      if (seen.has(id)) return false;
      seen.add(id);
      return (dependsOn.get(id) ?? []).some((parent) => reachesScaffold(parent, seen));
    };
    const orphans = planned.value.tasks.filter((task) => task.id !== "scaffold" && !reachesScaffold(task.id)).map((task) => task.id);
    expect(orphans).toEqual([]);
  });

  it("stamps the planned blueprint so a run follows the plan it was made with", () => {
    const on = planBlueprint(BLUEPRINT, undefined, undefined, { isModuleBuild: true });
    const off = planBlueprint(BLUEPRINT);
    expect(on.ok && on.value.blueprint.moduleBuild).toBe(true);
    expect(off.ok && off.value.blueprint.moduleBuild).toBe(false);
  });
});
