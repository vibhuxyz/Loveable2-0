import type { Tool } from "@repo/agent-core";
import type { WriteFence } from "@repo/planner";
import { createFencedBash } from "./fenced-bash";
import { fenceTools } from "./fence-tools";

export interface FencedTools {
  readonly tools: Tool[];
  readonly restoreFailures: () => readonly string[];
}

export function fenceTaskTools(tools: readonly Tool[], fence: WriteFence): FencedTools {
  const fencedBash = createFencedBash(fence);
  return { tools: fenceTools(tools, fence).map(fencedBash.wrap), restoreFailures: fencedBash.restoreFailures };
}
