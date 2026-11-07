import { FakeProvider } from "@repo/agent-core";
import { LocalSandboxProvider } from "@repo/sandbox";
import { startPoller } from "../../src/poller";

const WORKER_ID = process.env.CHAOS_WORKER_ID ?? "chaos-worker";
const LEASE_MS = Number(process.env.CHAOS_LEASE_MS ?? 12_000);
const POLL_MS = Number(process.env.CHAOS_POLL_MS ?? 500);
const MODEL = "chaos-fake-model";
const USAGE = { inputTokens: 100_000, outputTokens: 1_000 };
const CLASSIFICATION = {
  intent: "modify", changeType: "text", risk: "low", route: "none",
  component: "none", complexity: 1, ambiguity: 1, confidence: 0.9,
};

const provider = new FakeProvider(
  [
    { kind: "text", text: JSON.stringify(CLASSIFICATION) },
    { kind: "toolCall", toolCallId: "call-1", toolName: "write_file", args: { path: "hello.txt", content: "from chaos\n" }, usage: USAGE },
    { kind: "text", text: `Done by ${WORKER_ID}.`, usage: USAGE },
  ],
  MODEL,
);

startPoller(new LocalSandboxProvider(), {
  workerId: WORKER_ID,
  pollIntervalMs: POLL_MS,
  leaseDurationMs: LEASE_MS,
  provider,
});
