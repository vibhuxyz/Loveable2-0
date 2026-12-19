import { describe, expect, it } from "bun:test";
import { applyVersionView, latestEditableMessage } from "../src/features/agent/message-versions/apply-version-view";
import type { Msg } from "../src/features/agent/schemas/agentSchemas";

const msg = (seq: number, role: string, data: Msg["data"]): Msg => ({ id: `m${seq}`, seq, role, type: "text", content: `c${seq}`, data, createdAt: "2026-12-11T00:00:00Z" });
const messages = [msg(0, "user", {}), msg(1, "assistant", null), msg(2, "user", { versionOf: 0 }), msg(3, "assistant", null)];

describe("applyVersionView", () => {
  it("shows the latest version with a 2 / 2 switcher", () => {
    const view = applyVersionView(messages, new Map());
    expect(view.messages.map((m) => m.seq)).toEqual([2, 3]);
    expect(view.infoBySeq.get(2)).toEqual({ rootSeq: 0, index: 1, count: 2, previousSeq: 0, nextSeq: null });
  });

  it("shows the earlier version and its reply when selected", () => {
    const view = applyVersionView(messages, new Map([[0, 0]]));
    expect(view.messages.map((m) => m.seq)).toEqual([0, 1]);
    expect(view.infoBySeq.get(0)).toEqual({ rootSeq: 0, index: 0, count: 2, previousSeq: null, nextSeq: 2 });
  });

  it("only offers edit on the latest prompt when no chat turn follows", () => {
    expect(latestEditableMessage(messages)?.seq).toBe(2);
    expect(latestEditableMessage([...messages, msg(4, "user", null)])).toBeNull();
  });
});
