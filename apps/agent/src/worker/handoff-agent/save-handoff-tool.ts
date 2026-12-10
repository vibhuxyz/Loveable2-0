import type { Tool } from "@repo/agent-core";
import { SaveHandoffArgsSchema } from "@repo/contracts";
import { MAX_PRD_CHARS, SAVE_HANDOFF_TOOL } from "./constants";

export function createSaveHandoffTool(save: (content: string) => Promise<void>): { tool: Tool; saved: () => boolean } {
  let isSaved = false;
  const tool: Tool = {
    name: SAVE_HANDOFF_TOOL,
    description: "Save the project handoff notes. They are stored by the platform, never in the app's files.",
    args: SaveHandoffArgsSchema,
    executionMode: "sequential",
    async execute(args) {
      const parsed = SaveHandoffArgsSchema.safeParse(args);
      if (!parsed.success) return "Error: content is required.";
      const content = parsed.data.content.replaceAll("\u0000", "").trim();
      if (content.length === 0) return "Error: the handoff notes were empty.";
      if (content.length > MAX_PRD_CHARS) return `Error: the handoff notes are longer than ${MAX_PRD_CHARS} characters.`;
      await save(content);
      isSaved = true;
      return "Saved the handoff notes.";
    },
  };
  return { tool, saved: () => isSaved };
}
