import type { Runtime } from "@repo/agent-core";
import { DEFAULT_DESIGN_BLOCK, type Entity } from "@repo/contracts";
import { describe, expect, test } from "bun:test";
import { buildTaskPrompt } from "../src/build-task-prompt";
import { generateDataModelAttempt } from "../src/generate-data-model-attempt";
import { generatePublicApiAttempt } from "../src/generate-public-api-attempt";
import type { TaskDetail } from "../src/load-task-detail";

const TODO: Entity = { name: "Todo", fields: [{ name: "title", type: "String", required: true, unique: false }], relations: ["User"] };
const USER: Entity = { name: "User", fields: [{ name: "email", type: "String", required: true, unique: true }], relations: ["Todo"] };

function recordingRuntime(): { runtime: Runtime; written: Map<string, string> } {
  const written = new Map<string, string>();
  const runtime = { writeFile: async (path: string, content: string) => void written.set(path, content) } as unknown as Runtime;
  return { runtime, written };
}

function taskOf(overrides: Partial<TaskDetail>): TaskDetail {
  return {
    projectId: "project-1",
    type: "api",
    title: "API routes: Todo",
    owns: ["src/app/api/todo/**", "src/lib/owner.ts"],
    reads: [],
    acceptance: [],
    assetHints: [],
    assetSlots: [],
    entities: [TODO, USER],
    pages: [{ route: "/", purpose: "Single todo list", components: [] }],
    features: ["auth"],
    design: DEFAULT_DESIGN_BLOCK,
    isModuleBuild: false,
    ...overrides,
  };
}

describe("owned data generation", () => {
  test("gives entities related to User an owner field and leaves User alone", async () => {
    const { runtime, written } = recordingRuntime();
    await generateDataModelAttempt(taskOf({ type: "schema" }), runtime);
    expect(written.get("src/models/todo.ts")).toContain("ownerId:");
    expect(written.get("src/models/user.ts")).not.toContain("ownerId:");
  });

  test("writes per-owner routes and the owner module for an owned entity", async () => {
    const { runtime, written } = recordingRuntime();
    const result = await generatePublicApiAttempt(taskOf({}), runtime);
    expect(result.kind).toBe("completed");
    expect(written.get("src/app/api/todo/route.ts")).toContain("currentOwnerId");
    expect(written.get("src/app/api/todo/[id]/route.ts")).toContain("export async function DELETE");
    expect(written.get("src/lib/owner.ts")).toContain("getSessionUserId");
  });

  test("keeps the read-only public routes for entities nobody owns", async () => {
    const { runtime, written } = recordingRuntime();
    await generatePublicApiAttempt(taskOf({ title: "API routes: User", owns: ["src/app/api/user/**"] }), runtime);
    expect(written.get("src/app/api/user/route.ts")).not.toContain("currentOwnerId");
    expect(written.has("src/lib/owner.ts")).toBe(false);
  });
});

describe("account settings contract", () => {
  test("tells the auth task to export the session reader and the settings routes", () => {
    const prompt = buildTaskPrompt(taskOf({ type: "auth", title: "Auth" }), undefined);
    expect(prompt).toContain("Export async function getSessionUserId(): Promise<string | null> from src/auth/index.ts");
    expect(prompt).toContain("POST /api/auth/password");
  });

  test("limits the settings page to the account when the app has sign-in", () => {
    const pages = [{ route: "/settings", purpose: "Account settings", components: [] }];
    const withAuth = buildTaskPrompt(taskOf({ type: "page", title: "Page /settings: Account settings", pages }), undefined);
    const withoutAuth = buildTaskPrompt(taskOf({ type: "page", title: "Page /settings: Account settings", pages, features: [] }), undefined);
    expect(withAuth).toContain("Settings edits only the signed-in account");
    expect(withoutAuth).not.toContain("Settings edits only the signed-in account");
  });
});

describe("module builds", () => {
  test("keep owned lists per browser instead of importing an auth module they do not have", async () => {
    const { runtime, written } = recordingRuntime();
    await generatePublicApiAttempt(taskOf({ isModuleBuild: true }), runtime);
    expect(written.get("src/lib/owner.ts")).not.toContain("@/auth");
  });
});
