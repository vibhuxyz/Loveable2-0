import { describe, expect, test } from "bun:test";
import { contentSha256 } from "@repo/agent-core";
import { FakeProvider, type Runtime } from "@repo/agent-core";
import { DEFAULT_DESIGN_BLOCK, DEFAULT_LAYOUT_BLOCK, DEFAULT_RESPONSIVE_BLOCK } from "@repo/contracts";
import { MODULE_PROJECT_MARKER_PATH } from "@repo/modules";
import { compileTasks, createWriteFence } from "@repo/planner";
import { isModuleBuildEnabled, runModuleTask, type ModuleAgentOptions } from "../src/module-build";
import { defaultHomePage } from "../src/module-build/home-page";
import { buildModuleTaskPrompt } from "../src/module-build/prompt";
import { buildTaskDetail } from "../src/build-task-detail";
import type { TaskDetail } from "../src/load-task-detail";

const blueprint = {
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

const PACKAGE_JSON = JSON.stringify({ name: "shop", dependencies: { zod: "^4.4.3" } });

function memoryRuntime(): { runtime: Runtime; files: Map<string, string> } {
  const files = new Map<string, string>([["package.json", PACKAGE_JSON]]);
  const runtime: Runtime = {
    readFile: async (path) => {
      const content = files.get(path);
      if (content === undefined) throw new Error(`ENOENT: no such file ${path}`);
      return content;
    },
    writeFile: async (path, content) => void files.set(path, content),
    writeFileIfMatch: async (_path: string, content: string) => ({ kind: "written" as const, sha256: contentSha256(content) }),
    listDir: async () => ["next.config.ts", "package.json"],
    exec: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
  };
  return { runtime, files };
}

function taskFor(id: string): TaskDetail {
  const spec = compileTasks(blueprint, { isModuleBuild: true }).find((task) => task.id === id);
  if (!spec) throw new Error(`no task ${id}`);
  return { projectId: "shop", type: spec.type, title: spec.title, owns: spec.owns, reads: spec.reads, acceptance: [], assetHints: [], assetSlots: [], entities: blueprint.entities, pages: blueprint.pages, features: blueprint.features, design: DEFAULT_DESIGN_BLOCK, isModuleBuild: true };
}

function optionsWith(runtime: Runtime, provider: FakeProvider): ModuleAgentOptions {
  return { sessionId: "s1", model: "fake-model", plan: "FREE", runtime, signal: new AbortController().signal, providers: [provider] };
}

const patchCall = (file: string, patch: object) => ({ kind: "toolCall" as const, toolCallId: "c1", toolName: "update_config", args: { file, patch } });
const done = { kind: "text" as const, text: "done" };

async function scaffolded() {
  const project = memoryRuntime();
  await runModuleTask(taskFor("scaffold"), optionsWith(project.runtime, new FakeProvider([])));
  return project;
}

describe("module build", () => {
  test("is off unless the environment key is exactly 1", () => {
    expect(isModuleBuildEnabled({})).toBe(false);
    expect(isModuleBuildEnabled({ APPWRITE_MODULE_BUILD: "true" })).toBe(false);
    expect(isModuleBuildEnabled({ APPWRITE_MODULE_BUILD: "1" })).toBe(true);
  });

  test("the scaffold task delivers the page scaffold and leaves package.json alone", async () => {
    const { files } = await scaffolded();
    expect(files.has(MODULE_PROJECT_MARKER_PATH)).toBe(true);
    expect(files.has("src/app.config.ts")).toBe(true);
    expect(files.get("package.json")).toBe(PACKAGE_JSON);
  });

  test("a module task fails clearly when the scaffold has not run", async () => {
    const { runtime } = memoryRuntime();
    const attempt = await runModuleTask(taskFor("auth"), optionsWith(runtime, new FakeProvider([])));
    expect(attempt).toEqual({ kind: "failed", costCredits: 0, error: expect.stringContaining("scaffold has not been delivered") });
  });

  test("auth installs auth and rbac, then configures them, and every written path is inside the planner's owns", async () => {
    const { runtime, files } = await scaffolded();
    const task = taskFor("auth");
    const provider = new FakeProvider([patchCall("src/modules/auth/config.ts", { appearance: { brandName: "Shop" } }), done]);
    const attempt = await runModuleTask(task, optionsWith(runtime, provider));
    expect(attempt?.kind).toBe("completed");
    expect(files.get("src/modules/auth/config.ts")).toContain('"brandName": "Shop"');
    expect(files.has("src/modules/rbac/core/schema.ts")).toBe(true);
    const written = attempt?.kind === "completed" ? (attempt.writtenPaths ?? []) : [];
    expect(written).toContain("src/modules/auth/config.ts");
    expect(written).not.toContain("package.json");
    const fence = createWriteFence(task.owns);
    expect(written.filter((path) => !fence.check(path).allowed)).toEqual([]);
  });

  test("a bad setting is rejected by update_config and the settings file keeps its valid value", async () => {
    const { runtime, files } = await scaffolded();
    const provider = new FakeProvider([patchCall("src/modules/payments/config.ts", { currency: "dollars" }), done]);
    const attempt = await runModuleTask(taskFor("payments"), optionsWith(runtime, provider));
    expect(attempt?.kind).toBe("completed");
    expect(files.get("src/modules/payments/config.ts")).toContain('"currency": "INR"');
    expect(files.get("src/modules/payments/config.ts")).not.toContain("dollars");
  });

  test("only the home page task is handled; other pages and task types fall through to the normal path", async () => {
    const { runtime } = await scaffolded();
    const never = new FakeProvider([]);
    expect(await runModuleTask(taskFor("page-about"), optionsWith(runtime, never))).toBeUndefined();
    expect(await runModuleTask(taskFor("seed"), optionsWith(runtime, never))).toBeUndefined();
    const home = taskFor("page-home");
    const attempt = await runModuleTask(home, optionsWith(runtime, new FakeProvider([done])));
    expect(attempt?.kind).toBe("completed");
  });
});

describe("module build flag on the plan", () => {
  const source = (moduleBuild?: boolean) => ({
    projectId: "shop",
    task: { type: "PAGE", title: "Home", owns: [], reads: [] },
    blueprint: {
      requirements: [],
      entities: [],
      pages: [{ route: "/", purpose: "home", components: [] }],
      features: [],
      design: undefined,
      dependencyManifest: undefined,
      specification: undefined,
      ...(moduleBuild === undefined ? {} : { moduleBuild }),
    },
    assetSlotLists: [],
  });

  test("the task detail takes the flag from the saved blueprint, not the environment", () => {
    expect(buildTaskDetail(source(true)).isModuleBuild).toBe(true);
    expect(buildTaskDetail(source(false)).isModuleBuild).toBe(false);
    expect(buildTaskDetail(source()).isModuleBuild).toBe(false);
  });
});

describe("module home page images", () => {
  const slot = (overrides: Record<string, unknown>) => ({
    id: "/:Hero:0",
    pageRoute: "/",
    componentName: "hero.cinematic",
    purpose: "hero" as const,
    altText: "Stacked ceramic bowls",
    suggestedPrompt: "ceramics",
    status: "RESOLVED" as const,
    required: true,
    aspectRatio: "16:9",
    ...overrides,
  });
  const base = taskFor("page-home");

  test("the default hero uses the prepared hero image", () => {
    const home = defaultHomePage({ ...base, assetSlots: [slot({ finalPath: "/assets/hero/__hero_0.png" })] });
    expect(home.sections.hero.settings.content.image).toEqual({ src: "/assets/hero/__hero_0.png", alt: "Stacked ceramic bowls" });
  });

  test("the default hero has no image source while the hero image is not ready", () => {
    const home = defaultHomePage({ ...base, assetSlots: [slot({ status: "PENDING" })] });
    expect(home.sections.hero.settings.content.image.src).toBeUndefined();
  });

  test("the page prompt lists ready images and leaves out the unready ones", () => {
    const prompt = buildModuleTaskPrompt(
      { ...base, assetSlots: [slot({ finalPath: "/assets/hero/__hero_0.png" }), slot({ id: "/:Banner:1", purpose: "banner", status: "FAILED" })] },
      "page",
    );
    expect(prompt).toContain("use these exact values as image.src");
    expect(prompt).toContain("/assets/hero/__hero_0.png");
    expect(prompt.match(/image\.src/g)?.length).toBe(1);
  });

  test("other module tasks do not get the image list", () => {
    expect(buildModuleTaskPrompt({ ...base, assetSlots: [slot({ finalPath: "/assets/x.png" })] }, "auth")).not.toContain("/assets/x.png");
  });
});
