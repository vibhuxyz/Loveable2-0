import { randomUUID } from "node:crypto";
import { createMeteredProvider, OpenAiProvider, type MeteredUsage, type Provider, type UsageMeter } from "@repo/agent-core";
import { usdToCredits, type ChargePurpose } from "@repo/contracts";
import { chargeCall } from "@repo/db";
import { publishUsage } from "../stream/sse";

export interface RequestMeteringContext {
  readonly userId: string;
  readonly sessionId?: string;
}

export class RequestMetering {
  private callCount = 0;
  private readonly meteringId = randomUUID();

  constructor(private readonly context: RequestMeteringContext) {}

  providerFor(purpose: ChargePurpose, model: string): Provider {
    return createMeteredProvider(new OpenAiProvider({ model }), this.meterFor(purpose));
  }

  meterFor(purpose: ChargePurpose): UsageMeter {
    return { charge: (usage) => this.charge(purpose, usage) };
  }

  private async charge(purpose: ChargePurpose, usage: MeteredUsage): Promise<void> {
    const { userId, sessionId } = this.context;
    const result = await chargeCall({
      userId,
      purpose,
      ...(sessionId ? { sessionId } : {}),
      idempotencyKey: `call:${userId}:${this.meteringId}:${this.callCount++}`,
      costUsd: usage.costUsd,
      credits: usdToCredits(usage.costUsd),
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
    });
    if (result.kind === "charged" && sessionId && result.session) {
      publishUsage(sessionId, { kind: "usage", ...result.session, creditsRemaining: Math.max(0, result.creditsRemaining) });
    }
  }
}
