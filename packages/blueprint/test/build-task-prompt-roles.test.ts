import { DEFAULT_DESIGN_BLOCK } from "@repo/contracts";
import { describe, expect, test } from "bun:test";
import { buildTaskPrompt } from "../src/build-task-prompt";
import type { TaskDetail } from "../src/load-task-detail";

const PAGES = [
  { route: "/", purpose: "Single todo list", components: [] },
  { route: "/sign-in", purpose: "Optional sign-in", components: [] },
];

function taskOf(overrides: Partial<TaskDetail>): TaskDetail {
  return {
    projectId: "project-1",
    type: "app-shell",
    title: "App shell & navigation (nav.top-bar, footer.columns)",
    owns: ["src/app/layout.tsx"],
    reads: [],
    acceptance: [],
    assetHints: [],
    assetSlots: [],
    entities: [],
    pages: PAGES,
    features: [],
    design: DEFAULT_DESIGN_BLOCK,
    isModuleBuild: false,
    ...overrides,
  };
}

describe("buildTaskPrompt shell wiring", () => {
  test("tells the app shell to mount the built navigation and never write placeholders", () => {
    const prompt = buildTaskPrompt(taskOf({}), undefined);
    expect(prompt).toContain("The navigation and mobile menu in src/navigation are already built");
    expect(prompt).toContain("Never write placeholder text such as 'Product name'");
    expect(prompt).not.toContain("Show a Sign in link");
  });

  test("adds sign-in and sign-out to the shell only when the app has accounts", () => {
    const prompt = buildTaskPrompt(taskOf({ features: ["auth"] }), undefined);
    expect(prompt).toContain("Show a Sign in link to the sign-in page");
    expect(prompt).toContain("Sign out button");
  });

  test("gives the shell the project name as a flattened, capped brand", () => {
    const longName = `Todo\n  app ${"x".repeat(100)}`;
    const prompt = buildTaskPrompt(taskOf({ productName: longName }), undefined);
    const brandLine = prompt.split("\n").find((line) => line.startsWith("Product name (use it as the brand"));
    expect(brandLine).toContain("Todo app x");
    expect(brandLine?.endsWith("…")).toBe(true);
  });

  test("omits the brand line when the project has no name", () => {
    expect(buildTaskPrompt(taskOf({}), undefined)).not.toContain("Product name (use it as the brand");
  });

  test("keeps the header out of shared components and the layout out of the responsive task", () => {
    const component = buildTaskPrompt(taskOf({ type: "component", title: "Shared UI components" }), undefined);
    const responsive = buildTaskPrompt(taskOf({ type: "responsive", title: "Mobile navigation" }), undefined);
    expect(component).toContain("Do not build the site header, navigation, footer or sign-out button");
    expect(responsive).toContain("Do not edit src/app/layout.tsx");
    expect(responsive).toContain("- /sign-in: Optional sign-in");
  });
});
