import { describe, expect, it } from "bun:test";
import type { Entity, Page } from "@repo/contracts";
import { MAX_TASKS_PER_PLAN, matchPageEntity, planBlueprint } from "../src";
import { MAX_TOTAL_ENTITIES, MAX_TOTAL_PAGES } from "../src/universal/constants";

const BASE = {
  blueprintVersion: 1,
  intent: { type: "saas", domain: "todo", complexity: "simple" },
  stack: { framework: "next", db: "postgres", orm: "prisma", auth: "authjs", styling: "tailwind" },
  theme: { preset: "clean-modern", primary: "#111827" },
};

const TODO_APP = {
  ...BASE,
  entities: [
    { name: "Todo", fields: [{ name: "title", type: "String", required: true }], relations: ["User"] },
    { name: "User", fields: [{ name: "email", type: "String", required: true }], relations: ["Todo"] },
  ],
  pages: [
    { route: "/", purpose: "My todo list", components: [] },
    { route: "/login", purpose: "Sign in", components: [] },
    { route: "/settings", purpose: "Account settings", components: [] },
  ],
  features: ["auth"],
};

function featurePlan(input: unknown) {
  const plan = planBlueprint(input, undefined, undefined, { isFeatureBuild: true });
  if (!plan.ok) throw new Error(JSON.stringify(plan.issues));
  return plan.value;
}

function featureOf(plan: ReturnType<typeof featurePlan>, id: string): string | undefined {
  return plan.tasks.find((task) => task.id === id)?.featureId;
}

describe("feature slices", () => {
  it("builds foundation, sign-in, the todo feature, the account and then the shell, one at a time", () => {
    const plan = featurePlan(TODO_APP);
    expect(featureOf(plan, "auth")).toBe("auth");
    expect(featureOf(plan, "page-login")).toBe("auth");
    expect(featureOf(plan, "api-todo")).toBe("entity-todo");
    expect(featureOf(plan, "page-home")).toBe("entity-todo");
    expect(featureOf(plan, "page-settings")).toBe("account");
    expect(featureOf(plan, "app-shell")).toBe("finish");
    const dependsOn = plan.graph.dependsOn;
    expect(dependsOn.get("api-todo")).toContain("check-auth");
    expect(dependsOn.get("check-entity-todo")).toEqual(expect.arrayContaining(["api-todo", "page-home"]));
    expect(dependsOn.get("page-settings")).toContain("check-entity-todo");
    expect(plan.tasks.some((task) => task.id === "check-finish")).toBe(false);
  });

  it("lets the backend and frontend of one feature run side by side", () => {
    const plan = featurePlan(TODO_APP);
    expect(plan.graph.dependsOn.get("page-home") ?? []).not.toContain("api-todo");
    expect(plan.graph.dependsOn.get("api-todo") ?? []).not.toContain("page-home");
  });

  it("gates every task after the foundation behind the previous feature check", () => {
    const plan = featurePlan(TODO_APP);
    const gated = plan.tasks.filter((task) => task.featureId !== "foundation" && task.type !== "feature-check");
    expect(gated.every((task) => task.reads.some((read) => read.startsWith("feature:")))).toBe(true);
  });

  it("leaves plans without the flag unchanged", () => {
    const plan = planBlueprint(TODO_APP);
    if (!plan.ok) throw new Error("expected a plan");
    expect(plan.value.tasks.some((task) => task.type === "feature-check" || task.featureId !== undefined)).toBe(false);
  });

  it("plans the largest blueprint with one feature per entity without cycles", () => {
    const entities = Array.from({ length: MAX_TOTAL_ENTITIES }, (_, index) => ({
      name: `Entity${index + 1}`,
      fields: [{ name: "name", type: "String", required: true }],
      relations: [],
    }));
    const pages = Array.from({ length: MAX_TOTAL_PAGES }, (_, index) => ({
      route: index === 0 ? "/" : `/entity${index}`,
      purpose: `page ${index}`,
      components: [],
    }));
    const plan = featurePlan({ ...BASE, entities, pages, features: ["auth", "payments"] });
    expect(plan.tasks.length).toBeLessThanOrEqual(MAX_TASKS_PER_PLAN);
    expect(plan.tasks.filter((task) => task.type === "feature-check").length).toBeGreaterThan(MAX_TOTAL_ENTITIES / 2);
  });
});

describe("matchPageEntity", () => {
  const entity = (name: string): Entity => ({ name, fields: [], relations: [] });
  const page = (route: string, purpose: string): Page => ({ route, purpose, components: [] });
  const ENTITIES = [entity("Category"), entity("OrderItem"), entity("Order")];

  it("matches plurals and multi-word names in the route first", () => {
    expect(matchPageEntity(page("/categories", "Browse"), ENTITIES, undefined)?.name).toBe("Category");
    expect(matchPageEntity(page("/order-items/[id]", "Details"), ENTITIES, undefined)?.name).toBe("OrderItem");
  });

  it("falls back to the purpose, then to the home entity for the home page", () => {
    expect(matchPageEntity(page("/dashboard", "Recent orders"), ENTITIES, undefined)?.name).toBe("Order");
    expect(matchPageEntity(page("/", "Welcome"), ENTITIES, entity("Order"))?.name).toBe("Order");
    expect(matchPageEntity(page("/about", "About us"), ENTITIES, undefined)).toBeUndefined();
  });
});
