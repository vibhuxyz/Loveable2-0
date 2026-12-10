import type { Message, Provider, ProviderChunk, Runtime, ToolSpec } from "@repo/agent-core";
import { contentSha256 } from "@repo/agent-core";

export type ProviderStep = (messages: readonly Message[]) => ProviderChunk[];

export class StepProvider implements Provider {
  readonly model = "step-model";
  readonly seen: Message[][] = [];
  private cursor = 0;

  constructor(private readonly steps: readonly ProviderStep[]) {}

  async *stream(messages: Message[], _tools: ToolSpec[], _opts: { signal: AbortSignal }): AsyncIterable<ProviderChunk> {
    this.seen.push([...messages]);
    const step = this.steps[this.cursor];
    this.cursor += 1;
    if (!step) throw new Error("StepProvider: script exhausted");
    yield* step(messages);
  }
}

export function callTool(toolName: string, args: Record<string, unknown>): ProviderChunk[] {
  return [
    { type: "tool_call", toolCallId: `${toolName}-${Math.random().toString(36).slice(2, 8)}`, toolName, args },
    { type: "stop", reason: "tool_use" },
  ];
}

export function say(text: string): ProviderChunk[] {
  return [{ type: "text_delta", delta: text }, { type: "stop", reason: "end_turn" }];
}

export function lastToolResult(messages: readonly Message[]): string {
  const last = [...messages].reverse().find((message) => message.type === "toolResponse");
  return last && last.type === "toolResponse" ? last.content : "";
}

export function refIn(result: string, role: string, name: string): string {
  const ref = new RegExp(`\\[(\\d+\\.\\d+)\\] ${role} "${name}"`).exec(result)?.[1];
  if (!ref) throw new Error(`no ${role} "${name}" in the last tool result:\n${result}`);
  return ref;
}

export const stubRuntime: Runtime & { flush(): Promise<void> } = {
  readFile: async () => "",
  writeFile: async () => {},
  writeFileIfMatch: async (_path: string, content: string) => ({ kind: "written" as const, sha256: contentSha256(content) }),
  listDir: async () => [],
  exec: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
  flush: async () => {},
};
