import { isSeqInRanges, latestPromptGroup, supersededRanges } from "@repo/contracts";
import type { Msg } from "../schemas/agentSchemas";

export interface VersionInfo {
  readonly rootSeq: number;
  readonly index: number;
  readonly count: number;
  readonly previousSeq: number | null;
  readonly nextSeq: number | null;
}

export interface VersionView {
  readonly messages: readonly Msg[];
  readonly infoBySeq: ReadonlyMap<number, VersionInfo>;
}

function infoFor(versionSeqs: readonly number[], rootSeq: number, shownSeq: number): VersionInfo {
  const index = versionSeqs.indexOf(shownSeq);
  return {
    rootSeq,
    index,
    count: versionSeqs.length,
    previousSeq: versionSeqs[index - 1] ?? null,
    nextSeq: versionSeqs[index + 1] ?? null,
  };
}

export function applyVersionView(messages: readonly Msg[], selectedByRoot: ReadonlyMap<number, number>): VersionView {
  const latest = latestPromptGroup(messages);
  const selection = latest && selectedByRoot.has(latest.rootSeq) ? new Map([[latest.rootSeq, selectedByRoot.get(latest.rootSeq) ?? 0]]) : new Map<number, number>();
  const hidden = supersededRanges(messages, selection);
  const infoBySeq = new Map<number, VersionInfo>();
  if (latest && latest.versionSeqs.length > 1) {
    const shownSeq = selection.get(latest.rootSeq) ?? latest.versionSeqs.at(-1) ?? latest.rootSeq;
    infoBySeq.set(shownSeq, infoFor(latest.versionSeqs, latest.rootSeq, shownSeq));
  }
  return { messages: messages.filter((msg) => !isSeqInRanges(msg.seq, hidden)), infoBySeq };
}

export function latestEditableMessage(messages: readonly Msg[]): Msg | null {
  const lastSeq = latestPromptGroup(messages)?.versionSeqs.at(-1);
  const prompt = messages.find((msg) => msg.seq === lastSeq && msg.data !== null);
  if (!prompt) return null;
  const hasLaterChatTurn = messages.some((msg) => msg.seq > prompt.seq && msg.role === "user" && msg.data === null);
  return hasLaterChatTurn ? null : prompt;
}
