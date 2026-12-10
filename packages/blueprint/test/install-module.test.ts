import { describe, expect, test } from "bun:test";
import { contentSha256 } from "@repo/agent-core";
import type { Runtime } from "@repo/agent-core";
import { APP_CONFIG_PATH, checksumFiles, formatConfigFile, parseConfigFile } from "@repo/modules";
import { MODULE_DEFINITIONS } from "@repo/modules/library";
import { AppConfigSchema } from "@repo/ui-system/app-config";
import { ModuleInstallError, deliverPageScaffold, installModule, upgradeModules } from "../src";

const page = {
  order: ["hero"],
  sections: {
    hero: {
      type: "hero.cinematic",
      settings: {
        content: { title: "Shop", image: { alt: "Shop" }, actions: [] },
        layout: { align: "start", height: "full" },
        style: { scrim: "standard" },
        animation: { entrance: "rise", imageMotion: "zoom" },
      },
    },
  },
};

function memoryRuntime(files: Record<string, string> = {}): { runtime: Runtime; files: Map<string, string> } {
  const store = new Map(Object.entries(files));
  const runtime: Runtime = {
    readFile: async (path) => {
      const content = store.get(path);
      if (content === undefined) throw new Error(`ENOENT: no such file ${path}`);
      return content;
    },
    writeFile: async (path, content) => {
      store.set(path, content);
    },
    writeFileIfMatch: async (_path: string, content: string) => ({ kind: "written" as const, sha256: contentSha256(content) }),
    listDir: async () => [],
    exec: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
  };
  return { runtime, files: store };
}

async function moduleProject() {
  const project = memoryRuntime({ "package.json": JSON.stringify({ name: "shop", dependencies: { zod: "^4.4.3" } }) });
  await deliverPageScaffold(page, { runtime: project.runtime, projectTree: ["next.config.ts"] });
  return project;
}

function installedModules(files: Map<string, string>) {
  const parsed = parseConfigFile(files.get(APP_CONFIG_PATH) ?? "");
  if (!parsed.ok) throw new Error(parsed.reason);
  return AppConfigSchema.parse(parsed.parts.value).modules;
}

describe("installModule", () => {
  test("installs a module's required modules first and records version, checksum and core files", async () => {
    const { runtime, files } = await moduleProject();
    const result = await installModule({ runtime, moduleId: "rbac" });
    expect(result.installed).toEqual(["auth", "rbac"]);
    expect(files.has("src/modules/auth/core/routes/sign-in.ts")).toBe(true);
    expect(files.has("src/modules/rbac/core/access.ts")).toBe(true);
    expect(files.has("src/modules/auth/config.ts")).toBe(true);
    expect(files.get("src/modules/rbac/extend.ts")).toContain("Partial<RbacHooks>");
    expect(files.get("src/app/api/auth/sign-in/route.ts")).toContain("@/modules/auth/core/routes/sign-in");
    expect(files.has("src/app/(auth)/sign-in/page.tsx")).toBe(true);
    expect(files.has("src/app/403/page.tsx")).toBe(true);
    const modules = installedModules(files);
    expect(modules.map((module) => module.id)).toEqual(["auth", "rbac"]);
    expect(modules[0]?.coreChecksum).toMatch(/^[0-9a-f]{64}$/);
    expect(modules[0]?.coreFiles).toContain("routes/sign-in.ts");
    expect(result.dependenciesAdded).toEqual(["bcryptjs"]);
    expect(JSON.parse(files.get("package.json") ?? "{}").dependencies).toEqual({ bcryptjs: "^3.0.3", zod: "^4.4.3" });
  }, 30_000);

  test("is idempotent and never overwrites settings or hooks the agent has edited", async () => {
    const { runtime, files } = await moduleProject();
    await installModule({ runtime, moduleId: "auth" });
    files.set("src/modules/auth/config.ts", "// edited\n");
    files.set("src/app/api/auth/me/route.ts", "// edited mount\n");
    const again = await installModule({ runtime, moduleId: "auth" });
    expect(again.installed).toEqual([]);
    expect(again.written).toEqual([]);
    expect(files.get("src/modules/auth/config.ts")).toBe("// edited\n");
    expect(files.get("src/app/api/auth/me/route.ts")).toBe("// edited mount\n");
  }, 30_000);

  test("refuses unknown modules and projects without the scaffold", async () => {
    const { runtime } = await moduleProject();
    await expect(installModule({ runtime, moduleId: "nope" })).rejects.toThrow(/Unknown module/);
    const bare = memoryRuntime({});
    await expect(installModule({ runtime: bare.runtime, moduleId: "auth" })).rejects.toBeInstanceOf(ModuleInstallError);
  });

  test("shipped settings are canonical and match each module's schema", async () => {
    const { runtime, files } = await moduleProject();
    await installModule({ runtime, moduleId: "rbac" });
    for (const definition of MODULE_DEFINITIONS.filter((item) => ["auth", "rbac"].includes(item.manifest.id))) {
      const parsed = parseConfigFile(files.get(`src/modules/${definition.manifest.id}/config.ts`) ?? "");
      expect(parsed.ok).toBe(true);
      expect(parsed.ok && definition.settingsSchema.safeParse(parsed.parts.value).success).toBe(true);
    }
  }, 30_000);
});

const AUTH_VERSION = MODULE_DEFINITIONS.find((definition) => definition.manifest.id === "auth")?.manifest.version ?? "";

async function setRecordVersion(files: Map<string, string>, id: string, version: string): Promise<void> {
  const parsed = parseConfigFile(files.get(APP_CONFIG_PATH) ?? "");
  if (!parsed.ok) throw new Error(parsed.reason);
  const config = AppConfigSchema.parse(parsed.parts.value);
  const modules = config.modules.map((record) => (record.id === id ? { ...record, version } : record));
  files.set(APP_CONFIG_PATH, formatConfigFile({ ...parsed.parts, value: { ...config, modules } }));
}

describe("installing over older requirements", () => {
  test("refreshes an outdated, unmodified required module before installing", async () => {
    const { runtime, files } = await moduleProject();
    await installModule({ runtime, moduleId: "rbac" });
    await setRecordVersion(files, "rbac", "0.9.0");
    const result = await installModule({ runtime, moduleId: "crud" });
    expect(result.installed).toEqual(["crud"]);
    const rbacVersion = MODULE_DEFINITIONS.find((definition) => definition.manifest.id === "rbac")?.manifest.version;
    expect(installedModules(files).find((record) => record.id === "rbac")?.version).toBe(rbacVersion ?? "");
    expect(files.has("src/modules/crud/core/handlers/list-records.ts")).toBe(true);
    expect(files.get("src/app/api/crud/[resource]/route.ts")).toContain("@/modules/crud/core/routes/collection");
  }, 60_000);

  test("stops with a clear message when the outdated required module was modified", async () => {
    const { runtime, files } = await moduleProject();
    await installModule({ runtime, moduleId: "rbac" });
    await setRecordVersion(files, "rbac", "0.9.0");
    files.set("src/modules/rbac/core/access.ts", "export const changed = true;\n");
    await expect(installModule({ runtime, moduleId: "crud" })).rejects.toThrow(/rbac \(modified\) must be upgraded first/);
    expect(files.has("src/modules/crud/core/schema.ts")).toBe(false);
  }, 60_000);
});

describe("files a new version drops", () => {
  test("are overwritten with an empty module, so they cannot break the app, and are reported", async () => {
    const { runtime, files } = await moduleProject();
    await installModule({ runtime, moduleId: "auth" });
    const parsed = parseConfigFile(files.get(APP_CONFIG_PATH) ?? "");
    if (!parsed.ok) throw new Error(parsed.reason);
    const config = AppConfigSchema.parse(parsed.parts.value);
    const record = config.modules.find((item) => item.id === "auth");
    if (!record) throw new Error("auth not installed");
    const legacyPath = "src/modules/auth/core/legacy.ts";
    files.set(legacyPath, 'import { gone } from "./removed";\nexport const legacy = gone;\n');
    const coreFiles = [...record.coreFiles, "legacy.ts"].sort();
    const checksum = checksumFiles(coreFiles.map((relative) => ({ path: `src/modules/auth/core/${relative}`, content: files.get(`src/modules/auth/core/${relative}`) ?? "" })));
    const modules = config.modules.map((item) => (item.id === "auth" ? { ...item, coreFiles, coreChecksum: checksum, version: "0.9.0" } : item));
    files.set(APP_CONFIG_PATH, formatConfigFile({ ...parsed.parts, value: { ...config, modules } }));
    const outcomes = await upgradeModules({ runtime });
    expect(outcomes[0]).toMatchObject({ status: "upgraded", obsoleteFiles: [legacyPath] });
    expect(files.get(legacyPath)).toBe("export {};\n");
    expect(installedModules(files)[0]?.coreFiles).not.toContain("legacy.ts");
  }, 60_000);
});

describe("upgradeModules", () => {
  const bumped = MODULE_DEFINITIONS.map((definition) => ({ ...definition, manifest: { ...definition.manifest, version: "9.9.9" } }));

  test("replaces an unmodified core and records the new version", async () => {
    const { runtime, files } = await moduleProject();
    await installModule({ runtime, moduleId: "auth" });
    const outcomes = await upgradeModules({ runtime, definitions: bumped });
    expect(outcomes).toEqual([{ id: "auth", status: "upgraded", from: AUTH_VERSION, to: "9.9.9", obsoleteFiles: [], settingsAdded: [] }]);
    expect(installedModules(files)[0]?.version).toBe("9.9.9");
    expect(await upgradeModules({ runtime, definitions: bumped })).toEqual([{ id: "auth", status: "current", version: "9.9.9" }]);
  }, 30_000);

  test("adds settings introduced by a new version without changing the ones already set", async () => {
    const { runtime, files } = await moduleProject();
    await installModule({ runtime, moduleId: "auth" });
    const settingsPath = "src/modules/auth/config.ts";
    const parsed = parseConfigFile(files.get(settingsPath) ?? "");
    if (!parsed.ok) throw new Error(parsed.reason);
    const { appearance: _removed, ...oldSettings } = parsed.parts.value as Record<string, unknown>;
    files.set(settingsPath, formatConfigFile({ ...parsed.parts, value: { ...oldSettings, sessionDays: 7 } as never }));
    const outcomes = await upgradeModules({ runtime, definitions: bumped });
    expect(outcomes[0]).toMatchObject({ status: "upgraded", settingsAdded: ["appearance"] });
    const after = parseConfigFile(files.get(settingsPath) ?? "");
    expect(after.ok && (after.parts.value as { sessionDays: number }).sessionDays).toBe(7);
    expect(after.ok && (after.parts.value as { appearance: { layout: string } }).appearance.layout).toBe("centered");
  }, 30_000);

  test("reports a modified core and leaves it alone", async () => {
    const { runtime, files } = await moduleProject();
    await installModule({ runtime, moduleId: "auth" });
    files.set("src/modules/auth/core/constants.ts", "export const HACKED = true;\n");
    const outcomes = await upgradeModules({ runtime, definitions: bumped });
    expect(outcomes[0]?.status).toBe("modified");
    expect(files.get("src/modules/auth/core/constants.ts")).toBe("export const HACKED = true;\n");
    expect(installedModules(files)[0]?.version).toBe(AUTH_VERSION);
  }, 30_000);

  test("reports an ejected module without touching it, and a deleted core file as modified", async () => {
    const ejectedProject = await moduleProject();
    await installModule({ runtime: ejectedProject.runtime, moduleId: "auth" });
    const parsed = parseConfigFile(ejectedProject.files.get(APP_CONFIG_PATH) ?? "");
    if (!parsed.ok) throw new Error(parsed.reason);
    const config = AppConfigSchema.parse(parsed.parts.value);
    ejectedProject.files.set(APP_CONFIG_PATH, formatConfigFile({ ...parsed.parts, value: { ...config, ejected: { ...config.ejected, moduleIds: ["auth"] } } }));
    expect((await upgradeModules({ runtime: ejectedProject.runtime, definitions: bumped }))[0]?.status).toBe("ejected");
    const damaged = await moduleProject();
    await installModule({ runtime: damaged.runtime, moduleId: "auth" });
    damaged.files.delete("src/modules/auth/core/log.ts");
    expect((await upgradeModules({ runtime: damaged.runtime, definitions: bumped }))[0]).toMatchObject({ status: "modified", changedFiles: ["src/modules/auth/core/log.ts"] });
  }, 60_000);
});
