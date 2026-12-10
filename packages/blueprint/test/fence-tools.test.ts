import { describe, expect, it } from "bun:test";
import type { Runtime, Tool } from "@repo/agent-core";
import { createWriteFence } from "@repo/planner";
import { z } from "zod";
import { fenceTools } from "../src/task-run";

const RUNTIME = {} as Runtime;

function recordingTool(name: string, calls: string[]): Tool {
  return {
    name,
    description: name,
    args: z.unknown(),
    executionMode: "sequential",
    execute: async () => {
      calls.push(name);
      return "ok";
    },
  };
}

describe("fenceTools", () => {
  const fence = createWriteFence(["src/app/products/page.tsx", "src/components/products/**"]);

  it("refuses a write outside the owned files before it happens, and names what the task owns", async () => {
    const calls: string[] = [];
    const [write] = fenceTools([recordingTool("write_file", calls)], fence);
    const attempt = write?.execute({ path: "src/app/admin/category/page.tsx", content: "x" }, { runtime: RUNTIME });
    await expect(attempt).rejects.toThrow(
      'Cannot write "src/app/admin/category/page.tsx": outside the files this task owns. This task can write only: src/app/products/page.tsx, src/components/products',
    );
    expect(calls).toEqual([]);
  });

  it("lets writes and edits inside the owned files through", async () => {
    const calls: string[] = [];
    const [write, edit] = fenceTools([recordingTool("write_file", calls), recordingTool("edit_file", calls)], fence);
    await write?.execute({ path: "src/components/products/card.tsx", content: "x" }, { runtime: RUNTIME });
    await edit?.execute({ path: "./src/app/products/page.tsx", oldString: "a", newString: "b" }, { runtime: RUNTIME });
    expect(calls).toEqual(["write_file", "edit_file"]);
  });

  it("leaves tools that write no file untouched", async () => {
    const calls: string[] = [];
    const [read] = fenceTools([recordingTool("read_file", calls)], fence);
    await read?.execute({ path: "src/app/admin/page.tsx" }, { runtime: RUNTIME });
    expect(calls).toEqual(["read_file"]);
  });
});
