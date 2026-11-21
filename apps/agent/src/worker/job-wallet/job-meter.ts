import { createMeteredProvider, type AgentEventSink, type Provider, type UsageMeter } from "@repo/agent-core";
import type { ChargePurpose } from "@repo/contracts";

const UNSEQUENCED_USAGE = 0;

export interface JobMeterInput {
  readonly emit: AgentEventSink;
  readonly sessionId: string;
  readonly purpose: ChargePurpose;
}

export function createJobMeter(input: JobMeterInput): UsageMeter {
  return {
    charge: async (usage) => {
      await input.emit({
        type: "usage",
        seq: UNSEQUENCED_USAGE,
        sessionId: input.sessionId,
        purpose: input.purpose,
        model: usage.model,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        cachedInputTokens: usage.cachedInputTokens,
        costCredits: usage.costCredits,
      });
    },
  };
}

export function meterJobProvider(provider: Provider, input: JobMeterInput): Provider {
  return createMeteredProvider(provider, createJobMeter(input));
}
