import { runExclusive, type Runtime, type Tool, type ToolContext } from "@repo/agent-core";
import type { WriteFence } from "@repo/planner";
import { differingPaths, execViaRuntime, snapshotTree, type TreeSnapshot } from "@repo/tools";
import { restorePaths } from "./restore";

const BASH_TOOL = "bash";
const MAX_LISTED_PATHS = 20;

export interface FencedBash {
  readonly wrap: (tool: Tool) => Tool;
  readonly restoreFailures: () => readonly string[];
}

type CommandOutcome = { readonly ok: true; readonly text: string } | { readonly ok: false; readonly error: unknown };

function listed(paths: readonly string[]): string {
  const shown = paths.slice(0, MAX_LISTED_PATHS).join(", ");
  return paths.length > MAX_LISTED_PATHS ? `${shown} (+${paths.length - MAX_LISTED_PATHS} more)` : shown;
}

async function snapshot(runtime: Runtime): Promise<TreeSnapshot | undefined> {
  const result = await snapshotTree(execViaRuntime(runtime));
  return result.kind === "ok" ? result.snapshot : undefined;
}

async function runCommand(tool: Tool, args: unknown, ctx: ToolContext): Promise<CommandOutcome> {
  try {
    return { ok: true, text: await tool.execute(args, ctx) };
  } catch (error) {
    return { ok: false, error };
  }
}

function settle(outcome: CommandOutcome): string {
  if (outcome.ok) return outcome.text;
  throw outcome.error;
}

async function verifyRestored(runtime: Runtime, before: TreeSnapshot, paths: readonly string[]): Promise<string | undefined> {
  const after = await snapshot(runtime);
  if (!after) return "could not re-read the workspace after restoring";
  const stillDifferent = paths.filter((path) => before.blobs.get(path) !== after.blobs.get(path));
  return stillDifferent.length > 0 ? `still changed after restore: ${listed(stillDifferent)}` : undefined;
}

export function createFencedBash(fence: WriteFence): FencedBash {
  const failures: string[] = [];
  const guarded = async (tool: Tool, args: unknown, ctx: ToolContext): Promise<string> => {
    const before = await snapshot(ctx.runtime);
    const outcome = await runCommand(tool, args, ctx);
    if (!before) return settle(outcome);
    const after = await snapshot(ctx.runtime);
    const changed = after ? differingPaths(before.blobs, after.blobs) : [];
    const outside = changed.filter((path) => !fence.check(path).allowed);
    if (outside.length === 0) return settle(outcome);
    const problem = (await restorePaths(execViaRuntime(ctx.runtime), before, outside)) ?? (await verifyRestored(ctx.runtime, before, outside));
    if (problem) {
      failures.push(`${listed(outside)}: ${problem}`);
      throw new Error(`The command changed files this task does not own (${listed(outside)}) and they could not be restored: ${problem}. Stop and report this.`);
    }
    const output = outcome.ok ? `\n${outcome.text}` : "";
    throw new Error(`The command changed files this task does not own, so those changes were undone: ${listed(outside)}. Change only the files you own.${output}`);
  };
  return {
    wrap: (tool) => (tool.name === BASH_TOOL ? { ...tool, execute: (args, ctx) => runExclusive(ctx.runtime, () => guarded(tool, args, ctx)) } : tool),
    restoreFailures: () => failures,
  };
}
