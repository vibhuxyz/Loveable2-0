import { DEFAULT_DESIGN_BLOCK } from "@repo/contracts";
import { describe, expect, test } from "bun:test";
import { buildTaskPrompt } from "../src/build-task-prompt";
import type { TaskDetail } from "../src/load-task-detail";

function taskOf(overrides: Partial<TaskDetail>): TaskDetail {
  return {
    projectId: "project-1",
    type: "page",
    title: "Page /: Todo list",
    owns: ["src/app/page.tsx"],
    reads: ["src/components/**", "src/contracts/**", "feature:foundation"],
    acceptance: [],
    assetHints: [],
    assetSlots: [],
    entities: [],
    pages: [{ route: "/", purpose: "Todo list", components: [] }],
    features: ["auth"],
    design: DEFAULT_DESIGN_BLOCK,
    isModuleBuild: false,
    ...overrides,
  };
}

describe("contract prompt lines", () => {
  test("tell UI tasks to use the typed clients and hide virtual resources", () => {
    const prompt = buildTaskPrompt(taskOf({}), undefined);
    expect(prompt).toContain("never write fetch('/api/...') by hand");
    expect(prompt).toContain("(reads): src/components/**, src/contracts/**");
    expect(prompt).not.toContain("feature:foundation");
  });

  test("tell the auth task to match the auth contract", () => {
    const prompt = buildTaskPrompt(taskOf({ type: "auth", title: "Auth", reads: ["src/contracts/**"] }), undefined);
    expect(prompt).toContain("src/contracts/auth.ts is the fixed contract");
  });

  test("stay out of tasks planned before contracts existed", () => {
    expect(buildTaskPrompt(taskOf({ reads: ["src/components/**"] }), undefined)).not.toContain("typed clients");
  });
});
