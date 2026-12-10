import { describe, expect, test } from "bun:test";
import { compareAndWrite, type Runtime } from "@repo/agent-core";
import { APP_CONFIG_PATH } from "@repo/modules";
import { execBash } from "../src/shell";
import { appConfigSource, moduleProjectFiles } from "./memory-runtime";

const CORE_PATH = "src/modules/auth/core/session.ts";
const EXTEND_PATH = "src/modules/auth/extend.ts";
const SECTION_PATH = "src/components/patterns/hero/cinematic-hero.tsx";
const NEW_CORE_PATH = "src/modules/auth/core/backdoor.ts";
const ORIGINAL = "export const session = 1;";

function filesWithCore(extra: Record<string, string> = {}): Record<string, string> {
  return moduleProjectFiles({ [CORE_PATH]: ORIGINAL, [EXTEND_PATH]: "export {}", ...extra });
}

function shellRuntime(initial: Record<string, string>): { runtime: Runtime; files: Map<string, string> } {
  const files = new Map(Object.entries(initial));
  const runtime: Runtime = {
    readFile: async (path) => {
      const content = files.get(path);
      if (content === undefined) throw new Error(`ENOENT: no such file ${path}`);
      return content;
    },
    writeFile: async (path, content) => void files.set(path, content),
    writeFileIfMatch: compareAndWrite({ readIfExists: async (path) => files.get(path), replace: async (path, content) => void files.set(path, content) }),
    listDir: async () => [],
    exec: async (argv) => {
      const [binary, first = "", second = ""] = argv;
      if (binary === "find") {
        const listed = [...files.keys()].filter((path) => path.startsWith(`${first}/`));
        return { stdout: listed.join("\n"), stderr: "", exitCode: 0 };
      }
      if (binary === "rm") argv.slice(3).forEach((path) => files.delete(path));
      if (binary === "mutate") files.set(first, second);
      if (binary === "remove") files.delete(first);
      return { stdout: "", stderr: "", exitCode: 0 };
    },
  };
  return { runtime, files };
}

const run = (runtime: Runtime, argv: string[]) => execBash({ argv, timeoutMs: 1000 }, runtime);

describe("bash cannot change locked code", () => {
  test("reverts an edit to a module core file and says what happened", async () => {
    const { runtime, files } = shellRuntime(filesWithCore());
    await expect(run(runtime, ["mutate", CORE_PATH, "export const session = 2;"])).rejects.toThrow(/modified locked prebuilt code and was reverted[\s\S]*changed: src\/modules\/auth\/core\/session\.ts/);
    expect(files.get(CORE_PATH)).toBe(ORIGINAL);
  });

  test("removes a file created inside core", async () => {
    const { runtime, files } = shellRuntime(filesWithCore());
    await expect(run(runtime, ["mutate", NEW_CORE_PATH, "evil"])).rejects.toThrow(/created: src\/modules\/auth\/core\/backdoor\.ts/);
    expect(files.has(NEW_CORE_PATH)).toBe(false);
  });

  test("restores a deleted core file", async () => {
    const { runtime, files } = shellRuntime(filesWithCore());
    await expect(run(runtime, ["remove", CORE_PATH])).rejects.toThrow(/deleted: src\/modules\/auth\/core\/session\.ts/);
    expect(files.get(CORE_PATH)).toBe(ORIGINAL);
  });

  test("protects a section that is not ejected", async () => {
    const { runtime, files } = shellRuntime(filesWithCore());
    await expect(run(runtime, ["mutate", SECTION_PATH, "changed"])).rejects.toThrow(/cinematic-hero/);
    expect(files.get(SECTION_PATH)).toBe("export {}");
  });

  test("allows changes to extend.ts and files outside the locked layers", async () => {
    const { runtime, files } = shellRuntime(filesWithCore());
    await run(runtime, ["mutate", EXTEND_PATH, "export const hooks = {};"]);
    await run(runtime, ["mutate", "src/app/page.tsx", "export default 1;"]);
    expect(files.get(EXTEND_PATH)).toBe("export const hooks = {};");
    expect(files.get("src/app/page.tsx")).toBe("export default 1;");
  });

  test("allows editing the core of an ejected module", async () => {
    const ejected = appConfigSource({ moduleIds: ["auth"], sectionIds: [] });
    const { runtime, files } = shellRuntime(filesWithCore({ [APP_CONFIG_PATH]: ejected }));
    await run(runtime, ["mutate", CORE_PATH, "export const session = 2;"]);
    expect(files.get(CORE_PATH)).toBe("export const session = 2;");
  });

  test("does nothing outside a module project", async () => {
    const { runtime, files } = shellRuntime({ [CORE_PATH]: ORIGINAL });
    await run(runtime, ["mutate", CORE_PATH, "export const session = 2;"]);
    expect(files.get(CORE_PATH)).toBe("export const session = 2;");
  });

  test("reports a locked change even when the command itself failed", async () => {
    const { runtime, files } = shellRuntime(filesWithCore());
    const failing: Runtime = {
      ...runtime,
      exec: async (argv, options) => {
        if (argv[0] === "boom") {
          files.set(CORE_PATH, "half written");
          throw new Error("killed");
        }
        return runtime.exec(argv, options);
      },
    };
    await expect(run(failing, ["boom"])).rejects.toThrow(/reverted/);
    expect(files.get(CORE_PATH)).toBe(ORIGINAL);
  });

  test("passes read-only commands through without scanning", async () => {
    const { runtime } = shellRuntime(filesWithCore());
    let findCalls = 0;
    const counting: Runtime = { ...runtime, exec: async (argv, options) => { if (argv[0] === "find") findCalls += 1; return runtime.exec(argv, options); } };
    await run(counting, ["ls", "-la"]);
    expect(findCalls).toBe(0);
  });
});
