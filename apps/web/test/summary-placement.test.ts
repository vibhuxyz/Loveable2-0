import { describe, expect, it } from "bun:test";
import type { Msg } from "../src/features/agent/schemas/agentSchemas";
import type { TranscriptItem } from "../src/features/agent/transcript";
import { visibleTranscriptItems } from "../src/features/agent/transcript/chips/present";

function agentItem(id: string, data: Msg["data"]): TranscriptItem {
  const text: Msg = { id, seq: 0, role: "assistant", type: "text", content: id, data, createdAt: "2026-12-23T00:00:00.000Z" };
  return { kind: "agent", id, text, calls: [], isTurnEnd: false };
}

const handoff = agentItem("handoff", { handoff: true, summaryTitle: "Todo app complete" });

describe("summary placement", () => {
  it("moves the summary under the merge line", () => {
    const [source, merged] = visibleTranscriptItems([handoff, agentItem("merged", { merge: { merged: true } })], null);

    expect(source).toMatchObject({ isSummaryMoved: true });
    expect(merged).toMatchObject({ movedSummary: { title: "Todo app complete" } });
  });

  it("leaves the summary in place when the turn was not merged", () => {
    const items = [handoff, agentItem("blocked", { merge: { merged: false } })];

    expect(visibleTranscriptItems(items, null)).toEqual(items);
  });
});
