import type { Msg } from "../../schemas/agentSchemas";
import type { HandoffCard, TranscriptItem } from "../types";

const DELEGATED = /^Delegated to ([^:]+?)(?::|$)/;
const STATUS_LABELS: ReadonlySet<string> = new Set(["Memory Fetched", "Listing your available API keys"]);

export interface AgentPresentation {
  readonly text: string | null;
  readonly delegation: string | null;
  readonly statusLabel: string | null;
  readonly handoff: HandoffCard | null;
}

export function delegationAgent(text: string): string | undefined {
  return DELEGATED.exec(text.trim())?.[1]?.trim();
}

function createdPath(content: string): string | undefined {
  const match = /^Created (\/\S+)/.exec(content);
  return match?.[1];
}

function handoffCard(message: Msg): HandoffCard | null {
  const title = message.data?.summaryTitle;
  if (!title) return null;
  const note = message.data?.summaryNote;
  const path = createdPath(message.content);
  return {
    title,
    bullets: message.data?.summaryBullets ?? [],
    ...(note ? { note } : {}),
    ...(path ? { createdPath: path } : {}),
  };
}

function agentName(item: Extract<TranscriptItem, { kind: "agent" }>): string | undefined {
  if (!item.text) return undefined;
  return item.text.data?.delegation ?? delegationAgent(item.text.content);
}

function placeSummaryAfterMerge(items: readonly TranscriptItem[]): TranscriptItem[] {
  const placed = [...items];
  let pending: { index: number; card: HandoffCard } | null = null;
  for (const [index, item] of items.entries()) {
    if (item.kind === "user") pending = null;
    if (item.kind !== "agent" || !item.text) continue;
    const card = handoffCard(item.text);
    if (card) pending = { index, card };
    if (!pending || !item.text.data?.merge?.merged) continue;
    const source = placed[pending.index];
    if (source?.kind === "agent") placed[pending.index] = { ...source, isSummaryMoved: true };
    placed[index] = { ...item, movedSummary: pending.card };
    pending = null;
  }
  return placed;
}

export function visibleTranscriptItems(items: readonly TranscriptItem[], agent: string | null): TranscriptItem[] {
  const placed = placeSummaryAfterMerge(items);
  if (!agent) return placed;
  const kept: TranscriptItem[] = [];
  let active = false;
  for (const item of placed) {
    if (item.kind !== "agent") {
      kept.push(item);
      continue;
    }
    const name = agentName(item);
    if (name) active = name === agent;
    if (active) kept.push(item);
  }
  return kept;
}

export function presentAgentText(message: Msg | null): AgentPresentation {
  if (!message) return { text: null, delegation: null, statusLabel: null, handoff: null };
  const content = message.content.trim();
  const handoff = handoffCard(message);
  const fromLine = delegationAgent(content);
  const delegation = message.data?.delegation ?? fromLine ?? null;
  const statusLabel = STATUS_LABELS.has(content) ? content : null;
  const hideText = handoff !== null || fromLine !== undefined || statusLabel !== null;
  return { text: hideText ? null : message.content, delegation, statusLabel, handoff };
}
