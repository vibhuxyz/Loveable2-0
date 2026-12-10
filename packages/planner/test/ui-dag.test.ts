import { describe, expect, it } from "bun:test";
import { planBlueprint } from "../src";

const SAMPLE_APP = {
  blueprintVersion: 1,
  intent: {
    type: "saas",
    domain: "crm",
    complexity: "medium",
  },
  stack: {
    framework: "next",
    db: "postgres",
    orm: "prisma",
    auth: "authjs",
    styling: "tailwind",
  },
  entities: [
    {
      name: "Contact",
      fields: [{ name: "email", type: "String", required: true }],
      relations: [],
    },
  ],
  pages: [
    {
      route: "/",
      purpose: "dashboard",
      components: ["MetricsGrid"],
    },
    {
      route: "/contacts",
      purpose: "list contacts",
      components: ["ContactsTable"],
    },
  ],
  features: ["auth"],
  theme: { preset: "clean-modern", primary: "#111827" },
};

describe("UI task DAG (Slice 4c)", () => {
  it("compiles UI-shaped task types: design system -> app shell -> typography -> layout -> components -> pages -> responsive -> visual verification", () => {
    const plan = planBlueprint(SAMPLE_APP);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;

    const taskTypes = plan.value.tasks.map((t) => t.type);
    expect(taskTypes).toContain("theme");
    expect(taskTypes).toContain("app-shell");
    expect(taskTypes).toContain("typography");
    expect(taskTypes).toContain("layout");
    expect(taskTypes).toContain("component");
    expect(taskTypes).toContain("page");
    expect(taskTypes).toContain("responsive");
    expect(taskTypes).toContain("visual-verification");

    const appShell = plan.value.tasks.find((t) => t.type === "app-shell");
    const theme = plan.value.tasks.find((t) => t.type === "theme");
    const layout = plan.value.tasks.find((t) => t.type === "layout");
    const responsive = plan.value.tasks.find((t) => t.type === "responsive");
    const visual = plan.value.tasks.find((t) => t.type === "visual-verification");

    expect(appShell?.reads).toContain("src/app/globals.css");
    expect(theme?.owns).toContain("src/app/globals.css");

    const appShellDeps = plan.value.graph.dependsOn.get("app-shell") ?? [];
    expect(appShellDeps).toContain("theme");

    const layoutDeps = plan.value.graph.dependsOn.get("layout") ?? [];
    expect(layoutDeps).not.toContain("app-shell");
    expect(layoutDeps).toContain("typography");

    const visualDeps = plan.value.graph.dependsOn.get("visual-verification") ?? [];
    expect(visualDeps).toContain("responsive");
    expect(visualDeps).toContain("app-shell");
  });

  it("builds the app shell last so it can mount the navigation, the home page anchors and sign-in", () => {
    const plan = planBlueprint(SAMPLE_APP);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;

    const appShellDeps = plan.value.graph.dependsOn.get("app-shell") ?? [];
    expect(appShellDeps).toContain("responsive");
    expect(appShellDeps).toContain("components");
    expect(appShellDeps).toContain("page-home");
    expect(appShellDeps).toContain("auth");

    const responsiveDeps = plan.value.graph.dependsOn.get("responsive") ?? [];
    expect(responsiveDeps).not.toContain("app-shell");
  });

  it("builds owned data routes after sign-in and gives them the owner module", () => {
    const todoApp = {
      ...SAMPLE_APP,
      entities: [
        { name: "Todo", fields: [{ name: "title", type: "String", required: true }], relations: ["User"] },
        { name: "User", fields: [{ name: "email", type: "String", required: true }], relations: ["Todo"] },
      ],
      pages: [...SAMPLE_APP.pages, { route: "/settings", purpose: "Account settings", components: [] }],
    };
    const plan = planBlueprint(todoApp);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;

    const todoApi = plan.value.tasks.find((task) => task.id === "api-todo");
    const userApi = plan.value.tasks.find((task) => task.id === "api-user");
    expect(todoApi?.owns).toContain("src/lib/owner.ts");
    expect(userApi?.owns).not.toContain("src/lib/owner.ts");
    expect(plan.value.graph.dependsOn.get("api-todo") ?? []).toContain("auth");
    expect(plan.value.graph.dependsOn.get("page-settings") ?? []).toContain("auth");
  });
});
