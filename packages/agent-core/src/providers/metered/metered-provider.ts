import type { Message } from "../../types";
import { costCredits } from "../pricing";
import type { Provider, ProviderChunk, ToolSpec } from "../types";
import type { UsageMeter } from "./types";

export function createMeteredProvider(provider: Provider, meter: UsageMeter): Provider {
  return {
    model: provider.model,
    async *stream(messages: Message[], tools: ToolSpec[], opts: { signal: AbortSignal }): AsyncIterable<ProviderChunk> {
      for await (const chunk of provider.stream(messages, tools, opts)) {
        if (chunk.type === "usage") {
          await meter.charge({
            model: provider.model,
            inputTokens: chunk.inputTokens,
            outputTokens: chunk.outputTokens,
            cachedInputTokens: chunk.cachedInputTokens ?? 0,
            costCredits: costCredits(provider.model, chunk),
          });
        }
        yield chunk;
      }
    },
  };
}
