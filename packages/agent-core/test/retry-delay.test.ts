import { describe, expect, test } from "bun:test";
import { DEFAULT_PROVIDER_RETRY_DELAY_MS, collectTurnWithRetry, retryDelayFor } from "../src/agent-loop";
import { classifyProviderFailure } from "../src/providers/provider-errors";
import type { Provider } from "../src/providers/types";

describe("retryDelayFor", () => {
  test("doubles the ceiling on every attempt", () => {
    expect(retryDelayFor(1_000, 0, 1)).toBe(1_000);
    expect(retryDelayFor(1_000, 1, 1)).toBe(2_000);
    expect(retryDelayFor(1_000, 3, 1)).toBe(8_000);
  });

  test("never waits less than half the ceiling and never more than the ceiling", () => {
    expect(retryDelayFor(1_000, 2, 0)).toBe(2_000);
    expect(retryDelayFor(1_000, 2, 0.5)).toBe(3_000);
    expect(retryDelayFor(1_000, 2, 0.999)).toBeLessThanOrEqual(4_000);
  });

  test("caps the wait", () => {
    expect(retryDelayFor(1_000, 10, 1)).toBe(15_000);
  });

  test("waits nothing when the base is zero", () => {
    expect(retryDelayFor(0, 4, 0.7)).toBe(0);
  });

  test("starts at a delay long enough to ride out a short DNS outage", () => {
    expect(DEFAULT_PROVIDER_RETRY_DELAY_MS).toBeGreaterThanOrEqual(1_000);
  });
});

describe("a failed DNS lookup", () => {
  test("is a transient failure, so it is retried and recovers", async () => {
    const message = "getaddrinfo ENOTFOUND generativelanguage.googleapis.com";
    expect(classifyProviderFailure(message)).toBe("transient");
    let calls = 0;
    const provider: Provider = {
      model: "fake-model",
      async *stream() {
        calls += 1;
        if (calls < 3) throw new Error(message);
        yield { type: "text_delta" as const, delta: "ok" };
        yield { type: "stop" as const, reason: "end_turn" as const };
      },
    };
    let seq = 0;
    const { turn } = await collectTurnWithRetry([provider], [], [], new AbortController().signal, async () => {}, "s", () => (seq += 1), 0);
    expect(turn.text).toBe("ok");
    expect(calls).toBe(3);
  });
});
