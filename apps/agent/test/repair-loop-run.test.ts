import { describe, expect, it } from "bun:test";
import type { Tool } from "@repo/agent-core";
import type { BrowserCheckResult, Finding } from "@repo/browser";
import { NoDiagnosticArgsSchema } from "@repo/contracts";
import type { TreeSnapshot } from "@repo/tools";
import { runBrowserRepair, type RepairSession } from "../src/worker/browser-repair";
import type { PersistFields } from "../src/worker/persist";
import { REPRODUCE_FIRST_MESSAGE } from "../src/worker/repair-loop";

const SERVER_ERROR: Finding = { kind: "http-error", severity: "error", route: "/todos", viewport: "desktop", message: "Request returned 500: /api/todos" };
const CRASH: Finding = { kind: "page-error", severity: "error", route: "/todos", viewport: "desktop", message: "Uncaught error: x is undefined" };
const TREE: TreeSnapshot = { treeHash: "t0", blobs: new Map() };

function checked(findings: readonly Finding[]): BrowserCheckResult {
  return {
    status: "checked",
    report: { baseUrl: "http://127.0.0.1:3000", routes: ["/todos"], findings: [...findings], pages: [], pageShots: [], durationMs: 1 },
  } as unknown as BrowserCheckResult;
}

function tool(name: string, output: string): Tool {
  return { name, description: name, args: NoDiagnosticArgsSchema, executionMode: "sequential", execute: async () => output };
}

function checkpointSpy() {
  const restored: string[] = [];
  return {
    restored,
    checkpoint: {
      take: async () => TREE,
      changesSince: async () => "diff --git a/src/app/page.tsx",
      restore: async (before: TreeSnapshot) => {
        restored.push(before.treeHash);
        return true;
      },
    },
  };
}

const persist = async (_fields: PersistFields) => undefined;

describe("bounded browser repair loop", () => {
  it("rolls back an attempt that breaks the build, then retries with the next strategy", async () => {
    const { restored, checkpoint } = checkpointSpy();
    const turns = [false, true];
    const prompts: string[] = [];
    const outcome = await runBrowserRepair({
      check: checked([SERVER_ERROR]),
      issues: [],
      changedPaths: [],
      persist,
      checkpoint,
      runRepairTurn: async (prompt) => {
        prompts.push(prompt);
        return turns.shift() ?? true;
      },
      recheck: async () => checked([]),
    });
    expect(outcome).toBe("fixed");
    expect(restored).toEqual(["t0"]);
    expect(prompts[1]).toContain("was rolled back");
  });

  it("rolls back an attempt that adds blocking findings and reports rolled-back at the end", async () => {
    const { restored, checkpoint } = checkpointSpy();
    const outcome = await runBrowserRepair({
      check: checked([SERVER_ERROR]),
      issues: [],
      changedPaths: [],
      persist,
      checkpoint,
      runRepairTurn: async () => true,
      recheck: async () => checked([SERVER_ERROR, CRASH]),
    });
    expect(outcome).toBe("rolled-back");
    expect(restored).toHaveLength(3);
  });

  it("gives runtime failures diagnostic tools and refuses edits until evidence is gathered", async () => {
    const seen: string[] = [];
    const closed: string[] = [];
    await runBrowserRepair({
      check: checked([SERVER_ERROR]),
      issues: [],
      changedPaths: [],
      persist,
      maxAttempts: 1,
      openDiagnostics: async () => ({ tools: [tool("app_http_request", "500 Internal")], notes: [], close: async () => void closed.push("closed") }),
      runRepairTurn: async (_prompt, session?: RepairSession) => {
        expect(session?.isEvidenceRequired).toBe(true);
        seen.push(String(session?.evidence.hasEvidence()));
        return true;
      },
      recheck: async () => checked([]),
    });
    expect(seen).toEqual(["false"]);
    expect(closed).toEqual(["closed"]);
    expect(REPRODUCE_FIRST_MESSAGE).toContain("reproduce the failure");
  });
});
