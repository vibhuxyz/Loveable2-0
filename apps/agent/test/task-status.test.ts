import { describe, expect, it } from "bun:test";
import { plannedTaskLines, type StatusTask } from "../src/worker/task-status";
import { featureReadyFields } from "../src/worker/task-status/feature-ready";

const TASKS: StatusTask[] = [
  { id: "t1", type: "SCAFFOLD", title: "Scaffold project", owns: ["package.json"], featureId: "foundation" },
  { id: "t2", type: "AUTH", title: "Auth (email + session)", owns: ["src/auth/**"], featureId: "auth" },
  { id: "t3", type: "PAGE", title: "Page /login", owns: ["src/app/login/page.tsx"], featureId: "auth" },
  { id: "t4", type: "FEATURE_CHECK", title: "Check feature: Authentication", owns: ["feature:auth"], featureId: "auth" },
  { id: "t5", type: "API", title: "API routes: Todo", owns: ["src/app/api/todo/**"], featureId: "entity-todo" },
  { id: "t6", type: "PAGE", title: "Page /", owns: ["src/app/page.tsx"], featureId: "entity-todo" },
  { id: "t7", type: "FEATURE_CHECK", title: "Check feature: Todo management", owns: ["feature:entity-todo"], featureId: "entity-todo" },
];

describe("featureReadyFields", () => {
  it("announces a finished feature with the page to open in the preview", () => {
    const fields = featureReadyFields(TASKS[6] as StatusTask, TASKS);
    expect(fields?.content).toBe("✅ Feature ready: Todo management. It is open at / in the preview.");
    expect(fields?.data).toEqual({ featureReady: { featureId: "entity-todo", label: "Todo management", route: "/" } });
  });

  it("says nothing special for ordinary tasks", () => {
    expect(featureReadyFields(TASKS[4] as StatusTask, TASKS)).toBeUndefined();
  });
});

describe("plannedTaskLines", () => {
  it("groups the plan by feature in build order with one running number", () => {
    const lines = plannedTaskLines(TASKS).split("\n");
    expect(lines[0]).toBe("Foundation:");
    expect(lines).toContain("Authentication:");
    expect(lines).toContain("7. Check feature: Todo management");
  });

  it("keeps the flat list for plans without features", () => {
    expect(plannedTaskLines([{ id: "a", type: "PAGE", title: "Page /", owns: [] }])).toBe("1. Page /");
  });
});
