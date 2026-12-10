import { prisma } from "@repo/db";
import { MAX_METRIC_MESSAGES, TEXT_TYPE, TOOL_CALL_TYPE } from "./constants";
import { countMessages } from "./count-messages";
import type { RunMetrics } from "./types";

export async function collectRunMetrics(sessionId: string, durationMs: number): Promise<RunMetrics> {
  const [messages, session, turn] = await Promise.all([
    prisma.message.findMany({ where: { sessionId, type: { in: [TOOL_CALL_TYPE, TEXT_TYPE] } }, orderBy: { seq: "asc" }, take: MAX_METRIC_MESSAGES + 1, select: { type: true, content: true, data: true } }),
    prisma.session.findUniqueOrThrow({ where: { id: sessionId }, select: { costCredits: true, tokenIn: true, tokenOut: true } }),
    prisma.turnRecord.findFirst({ where: { sessionId }, orderBy: { createdAt: "desc" }, select: { verdict: true } }),
  ]);
  return {
    ...countMessages(messages.slice(0, MAX_METRIC_MESSAGES)),
    tokenIn: session.tokenIn,
    tokenOut: session.tokenOut,
    costCredits: session.costCredits.toString(),
    durationMs,
    finalVerdict: turn?.verdict ?? null,
    isMessageScanTruncated: messages.length > MAX_METRIC_MESSAGES,
  };
}
