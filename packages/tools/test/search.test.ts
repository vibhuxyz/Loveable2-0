import { describe, expect, test } from "bun:test";
import { contentSha256 } from "@repo/agent-core";
import type { Runtime } from "@repo/agent-core";
import { extendedPattern, grepTool } from "../src/search";

function recordingRuntime(calls: string[][]): Runtime {
  return {
    readFile: async () => "",
    writeFile: async () => undefined,
    writeFileIfMatch: async (_path: string, content: string) => ({ kind: "written" as const, sha256: contentSha256(content) }),
    listDir: async () => [],
    exec: async (argv) => {
      calls.push(argv);
      return { stdout: "src/a.ts:1:foo", stderr: "", exitCode: 0 };
    },
  };
}

describe("grep", () => {
  test("runs extended regular expressions so a|b finds either word", async () => {
    const calls: string[][] = [];
    await grepTool({ pattern: "foo|bar", path: "src" }, recordingRuntime(calls));
    expect(calls).toEqual([["grep", "-rnE", "--", "foo|bar", "src"]]);
  });

  test("treats the basic-syntax \\| as alternation too", () => {
    expect(extendedPattern("export function\\|export const")).toBe("export function|export const");
  });

  test("leaves a pattern without alternation unchanged", () => {
    expect(extendedPattern("use client")).toBe("use client");
  });
});
