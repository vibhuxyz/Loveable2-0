import { describe, expect, it } from "bun:test";
import { DEFAULT_DESIGN_BLOCK, DEFAULT_LAYOUT_BLOCK, DEFAULT_RESPONSIVE_BLOCK } from "@repo/contracts";
import { compileTasks, createWriteFence, planBlueprint } from "../src";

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

  it("still produces a valid plan", () => {
    const planned = planBlueprint(BLUEPRINT, undefined, undefined, { isModuleBuild: true });
    expect(planned.ok).toBe(true);
  });

  it("stamps the planned blueprint so a run follows the plan it was made with", () => {
    const on = planBlueprint(BLUEPRINT, undefined, undefined, { isModuleBuild: true });
    const off = planBlueprint(BLUEPRINT);
    expect(on.ok && on.value.blueprint.moduleBuild).toBe(true);
    expect(off.ok && off.value.blueprint.moduleBuild).toBe(false);
  });
});
