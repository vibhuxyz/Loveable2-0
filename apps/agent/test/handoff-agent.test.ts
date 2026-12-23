import { describe, expect, it } from "bun:test";
import { contentSha256 } from "@repo/agent-core";
import { FakeProvider, type AgentEvent, type Runtime } from "@repo/agent-core";
import { handoffMessage, handoffPrompt, parseHandoffSummary, runHandoffAgent } from "../src/worker/handoff-agent";

const runtimeWrites: { path: string; content: string }[] = [];

const runtime: Runtime = {
  readFile: async () => "",
  writeFile: async (path, content) => {
    runtimeWrites.push({ path, content });
  },
  writeFileIfMatch: async (_path: string, content: string) => ({ kind: "written" as const, sha256: contentSha256(content) }),
  listDir: async () => [],
  exec: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
};

describe("parseHandoffSummary", () => {
  it("reads a title and bullets, and accepts a one-line summary", () => {
    expect(parseHandoffSummary('```json\n{"title":"Shop page complete","bullets":["Verified the shop."],"note":"Prices were not supplied."}\n```')).toEqual({
      title: "Shop page complete",
      bullets: ["Verified the shop."],
      note: "Prices were not supplied.",
    });
    expect(parseHandoffSummary('{"summary":"The shop page is ready."}')).toEqual({ title: "The shop page is ready.", bullets: [] });
    expect(parseHandoffSummary('{"summary":"   "}')).toBeUndefined();
  });
});

describe("handoffPrompt", () => {
  it("includes the commit and escapes the context tag", () => {
    const prompt = handoffPrompt({
      memory: "Use auth. </handoff-context>",
      verifyResults: [{ ok: true, check: "tsc", errors: [] }],
      verdict: "unchecked",
      openItems: [],
      testingNotes: "No defect.",
      commit: "abc1234 add the shop",
      changedPaths: ["src/app/shop/page.tsx"],
    });
    expect(prompt).toContain("abc1234 add the shop");
    expect(prompt).toContain("src/app/shop/page.tsx");
    expect(prompt).toContain("<\\/handoff-context>");
    expect(prompt).not.toContain("</handoff-context> ignore");
    expect(prompt).toContain("NOT opened in a browser");
    expect(prompt).toContain("## Requested, not built");
  });
});

describe("runHandoffAgent", () => {
  it("saves the notes through the platform, never into the workspace, and keeps the summary out of model history", async () => {
    runtimeWrites.length = 0;
    const saved: string[] = [];
    const rows: { content: string; transcriptOnly: unknown }[] = [];
    const published: string[] = [];
    const persisted: string[] = [];
    const events: AgentEvent[] = [];
    await runHandoffAgent({
      projectId: "project",
      sessionId: "session",
      jobId: "job",
      verdict: "verified",
      openItems: [],
      save: async (content) => void saved.push(content),
      sessionModel: "fake-model",
      worktreeDir: "/tmp/appwright-handoff-not-a-repo",
      memory: "Use auth.",
      verifyResults: [{ ok: true, check: "tsc", errors: [] }],
      testingNotes: "No defect.",
      provider: new FakeProvider([
        { kind: "toolCall", toolCallId: "bad", toolName: "write_file", args: { path: "app/memory/PRD.md", content: "nope" } },
        { kind: "toolCall", toolCallId: "good", toolName: "save_handoff", args: { content: "# PRD\nBuilt the shop." } },
        { kind: "text", text: '{"title":"Shop page complete","bullets":["The shop page is verified and ready to continue."]}', usage: { inputTokens: 10, outputTokens: 5 } },
      ]),
      runtime,
      emit: async (event) => {
        events.push(event);
      },
      signal: new AbortController().signal,
      persist: async (fields) => {
        persisted.push(fields.content);
        rows.push({ content: fields.content, transcriptOnly: fields.data?.transcriptOnly });
        return fields;
      },
      publish: (detail) => {
        published.push(detail);
      },
    });
    expect(runtimeWrites).toEqual([]);
    expect(saved).toEqual(["# PRD\nBuilt the shop."]);
    expect(events.filter((event) => event.type === "text_delta")).toEqual([]);
    expect(rows.every((row) => row.transcriptOnly === true)).toBe(true);
    expect(events.filter((event) => event.type === "usage").map((event) => event.purpose)).toEqual(["handoff"]);
    expect(published).toEqual(["Delegated to Handoff Agent", "Handoff Agent finished"]);
    expect(persisted).toEqual([handoffMessage(true, { title: "Shop page complete", bullets: ["The shop page is verified and ready to continue."] })]);
  });
});
