import {
  isProviderCreditsDepleted,
  PROVIDER_CREDITS_DEPLETED_NOTICE,
  type AgentEvent,
  type AgentEventSink,
} from "@repo/agent-core";
import { publishChannel, sessionChannel } from "@repo/cache";
import { usdToCredits } from "@repo/contracts";
import { chargeUsage, prisma, type JobFenceRef } from "@repo/db";
import { createLogger } from "@repo/logger";
import { publishDelta, publishStatus, type PersistFields } from "./persist";

const log = createLogger("agent-job");

export interface EmitAdapterOptions {
  sessionId: string;
  userId: string;
  persist: (fields: PersistFields) => Promise<unknown>;
  fence?: JobFenceRef;
}

// Mirrors apps/api's createAgentEventHandler — same AgentEvent -> persisted
// row/SSE frame mapping, so the browser can't tell which process produced
// an event. Can't import that file directly (apps never import apps); this
// is the sandboxed path's own copy of the same small mapping.
export function createEmitAdapter(opts: EmitAdapterOptions): {
  emit: AgentEventSink;
} {
  const { sessionId, userId, persist, fence } = opts;
  let textBuffer = "";
  let usageSequence = 0;

  const flushText = async (): Promise<void> => {
    const text = textBuffer.trim();
    textBuffer = "";
    if (text) await persist({ role: "assistant", type: "text", content: text });
  };

  const emit = async (event: AgentEvent): Promise<void> => {
    switch (event.type) {
      case "text_delta":
        textBuffer += event.delta;
        publishDelta(sessionId, event.delta);
        break;
      case "tool_call_start":
        await flushText();
        publishStatus(sessionId, "RUNNING", `Running ${event.toolName}…`);
        await persist({
          role: "assistant",
          type: "toolCall",
          content: event.toolName,
          data: {
            toolCallId: event.toolCallId,
            toolName: event.toolName,
            args: event.args,
            providerMeta: event.providerMeta ?? null,
          },
        });
        break;
      case "tool_call_end":
        await persist({
          role: "tool",
          type: "toolResponse",
          content: event.result,
          data: { toolCallId: event.toolCallId },
        });
        break;
      case "tool_error":
        await persist({
          role: "tool",
          type: "toolResponse",
          content: `Error: ${event.error}`,
          data: { toolCallId: event.toolCallId },
        });
        break;
      case "usage": {
        const credits = usdToCredits(event.costUsd);
        const charged = fence
          ? await chargeUsage({ fence, sequence: usageSequence++, userId, sessionId, costUsd: event.costUsd, credits, inputTokens: event.inputTokens, outputTokens: event.outputTokens })
          : await chargeWithoutLedger({ userId, sessionId, event, credits });
        if (charged.kind === "duplicate") break;
        await publishChannel(sessionChannel(sessionId), {
          kind: "usage",
          ...charged.session,
          creditsRemaining: Math.max(0, charged.creditsRemaining),
        });
        break;
      }
      case "error": {
        const providerCreditsDepleted = isProviderCreditsDepleted(event.message);
        log.error("agent loop error", {
          sessionId,
          userId,
          providerCreditsDepleted,
          message: event.message,
        });
        await persist({
          role: "assistant",
          type: "text",
          content: providerCreditsDepleted
            ? PROVIDER_CREDITS_DEPLETED_NOTICE
            : `Something went wrong and the run stopped: ${event.message}`,
        });
        break;
      }
      case "agent_end":
        await flushText();
        break;
    }
  };

  return { emit };
}

async function chargeWithoutLedger(input: {
  userId: string;
  sessionId: string;
  credits: number;
  event: Extract<AgentEvent, { type: "usage" }>;
}) {
  const [session, user] = await prisma.$transaction([
    prisma.session.update({
      where: { id: input.sessionId },
      data: { cost: { increment: input.event.costUsd }, tokenIn: { increment: input.event.inputTokens }, tokenOut: { increment: input.event.outputTokens } },
      select: { cost: true, tokenIn: true, tokenOut: true },
    }),
    prisma.user.update({ where: { id: input.userId }, data: { credits: { decrement: input.credits } }, select: { credits: true } }),
  ]);
  return { kind: "charged", session, creditsRemaining: user.credits } as const;
}
