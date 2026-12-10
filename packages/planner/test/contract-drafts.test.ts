import { describe, expect, it } from "bun:test";
import { planBlueprint } from "../src";

const TODO_APP = {
  blueprintVersion: 1,
  intent: { type: "saas", domain: "todo", complexity: "simple" },
  stack: { framework: "next", db: "postgres", orm: "prisma", auth: "authjs", styling: "tailwind" },
  entities: [
    { name: "Todo", fields: [{ name: "title", type: "String", required: true }], relations: ["User"] },
    { name: "User", fields: [{ name: "email", type: "String", required: true }], relations: ["Todo"] },
  ],
  pages: [
    { route: "/", purpose: "todo list", components: ["TodoList"] },
    { route: "/settings", purpose: "account settings", components: ["SettingsForm"] },
  ],
  features: ["auth"],
  theme: { preset: "clean-modern", primary: "#111827" },
};

const STATIC_SITE = { ...TODO_APP, entities: [], features: [] };

describe("contract task", () => {
  it("is planned early and read by the API, auth and page tasks", () => {
    const plan = planBlueprint(TODO_APP);
    if (!plan.ok) throw new Error("expected a plan");
    const contract = plan.value.tasks.find((task) => task.type === "contract");
    expect(contract?.owns).toEqual(["src/contracts/**"]);
    const dependsOn = plan.value.graph.dependsOn;
    expect(dependsOn.get("api-todo")).toContain("contract");
    expect(dependsOn.get("auth")).toContain("contract");
    expect(dependsOn.get("page-settings")).toContain("contract");
    expect(dependsOn.get("contract") ?? []).not.toContain("schema");
  });

  it("is left out of apps with no data and no sign-in", () => {
    const plan = planBlueprint(STATIC_SITE);
    if (!plan.ok) throw new Error("expected a plan");
    expect(plan.value.tasks.some((task) => task.type === "contract")).toBe(false);
  });
});
