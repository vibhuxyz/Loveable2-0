import { isResumePrompt, isUserPromptRow } from "@repo/contracts";
import type { Msg } from "../schemas/agentSchemas";

export function lastUserRequest(messages: readonly Msg[]): string | undefined {
  return messages.findLast((msg) => isUserPromptRow(msg) && !isResumePrompt(msg.content))?.content;
}
