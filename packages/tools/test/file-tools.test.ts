import { describe, expect, it } from "bun:test";
import { FileVersions } from "../src/run-guard/file-versions";
import { editFileTool, readFileTool, writeFileTool } from "../src/fs";
import { memoryRuntime } from "./memory-runtime";

const longFile = Array.from({ length: 2_000 }, (_, index) => `const value${index} = ${index};`).join("\n");

describe("ranged read_file", () => {
  it("returns whole lines from the start and says where to continue, never dropping the middle", async () => {
    const { runtime } = memoryRuntime({ "src/big.ts": longFile });
    const first = await readFileTool({ path: "src/big.ts" }, runtime);
    const footer = /\[lines 1–(\d+) of 2000; continue with startLine=(\d+)\]/.exec(first);
    expect(footer).not.toBeNull();
    const last = Number(footer?.[1]);
    expect(Number(footer?.[2])).toBe(last + 1);
    const next = await readFileTool({ path: "src/big.ts", startLine: last + 1 }, runtime);
    expect(next).toContain(`${last + 1}\tconst value${last} = ${last};`);
    expect(first).not.toContain("truncated");
  });

  it("reads a requested window exactly", async () => {
    const { runtime } = memoryRuntime({ "src/big.ts": longFile });
    const window = await readFileTool({ path: "src/big.ts", startLine: 1000, lineCount: 2 }, runtime);
    expect(window).toContain("1000\tconst value999 = 999;");
    expect(window).toContain("1001\tconst value1000 = 1000;");
    expect(window).not.toContain("1002\t");
  });
});

describe("edit_file", () => {
  it("does not insert the same block twice when the edit is replayed", async () => {
    const { runtime, files } = memoryRuntime({ "src/a.ts": "import a from 'a';\nexport const x = 1;\n" });
    const edit = { path: "src/a.ts", oldString: "import a from 'a';", newString: "import a from 'a';\nimport b from 'b';" };
    await editFileTool(edit, runtime);
    const replay = await editFileTool(edit, runtime);
    expect(replay).toContain("already contains this change");
    expect(files.get("src/a.ts")?.match(/import b/g)?.length).toBe(1);
  });

  it("returns the edited region with line numbers", async () => {
    const { runtime } = memoryRuntime({ "src/a.ts": "one\ntwo\nthree\nfour\n" });
    const result = await editFileTool({ path: "src/a.ts", oldString: "three", newString: "THREE" }, runtime);
    expect(result).toContain("3\tTHREE");
    expect(result).toContain("1\tone");
  });
});

describe("write_file with known versions", () => {
  it("refuses to overwrite a file that changed after the agent read it", async () => {
    const { runtime, files } = memoryRuntime({ "src/a.ts": "original" });
    const versions = new FileVersions();
    await readFileTool({ path: "src/a.ts" }, runtime, versions);
    files.set("src/a.ts", "changed by a sibling task");
    await expect(writeFileTool({ path: "src/a.ts", content: "mine" }, runtime, versions)).rejects.toThrow("changed since you last read it");
    expect(files.get("src/a.ts")).toBe("changed by a sibling task");
  });

  it("writes after a fresh read and records the new version", async () => {
    const { runtime, files } = memoryRuntime({ "src/a.ts": "original" });
    const versions = new FileVersions();
    await readFileTool({ path: "src/a.ts" }, runtime, versions);
    await writeFileTool({ path: "src/a.ts", content: "first" }, runtime, versions);
    await writeFileTool({ path: "src/a.ts", content: "second" }, runtime, versions);
    expect(files.get("src/a.ts")).toBe("second");
  });
});
