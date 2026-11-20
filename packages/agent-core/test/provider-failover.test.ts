import { beforeEach, describe, expect, test } from "bun:test";
import { collectTurnWithRetry } from "../src/agent-loop";
import { providerCooldowns } from "../src/providers/provider-health";
import type { Provider } from "../src/providers/types";

function failingProvider(model: string, message: string, counter: { calls: number }): Provider {
  return {
    model,
    async *stream() {
      counter.calls += 1;
      throw new Error(message);
    },
  };
}

function workingProvider(model: string, counter: { calls: number }): Provider {
  return {
    model,
    async *stream() {
      counter.calls += 1;
      yield { type: "text_delta" as const, delta: "ok" };
      yield { type: "stop" as const, reason: "end_turn" as const };
    },
  };
}

async function collect(providers: readonly Provider[]) {
  let seq = 0;
  return collectTurnWithRetry(providers, [], [], new AbortController().signal, async () => {}, "s", () => (seq += 1), 0);
}

const NO_MONEY = 'OpenAI request failed: 402 {"error":{"message":"Insufficient Balance"}}';
const RATE_LIMITED = 'OpenAI request failed: 429 [{"error":{"status":"RESOURCE_EXHAUSTED","message":"retry in 5s"}}]';

beforeEach(() => providerCooldowns.clear());

describe("provider failover", () => {
  test("a 402 moves to the next provider without retrying the empty one", async () => {
    const empty = { calls: 0 };
    const funded = { calls: 0 };
    const { turn, billedModel } = await collect([
      failingProvider("gemini-3.7-flash", NO_MONEY, empty),
      workingProvider("deepseek-chat", funded),
    ]);
    expect(turn.text).toBe("ok");
    expect(billedModel).toBe("deepseek-chat");
    expect(empty.calls).toBe(1);
    expect(funded.calls).toBe(1);
  });

  test("skips a second model on the same empty account", async () => {
    const first = { calls: 0 };
    const sameAccount = { calls: 0 };
    const other = { calls: 0 };
    await collect([
      failingProvider("gemini-3.7-flash", NO_MONEY, first),
      workingProvider("gemini-3.1-pro-preview", sameAccount),
      workingProvider("deepseek-chat", other),
    ]);
    expect(sameAccount.calls).toBe(0);
    expect(other.calls).toBe(1);
  });

  test("remembers an empty provider so the next turn does not call it again", async () => {
    const empty = { calls: 0 };
    const funded = { calls: 0 };
    const providers = [failingProvider("gemini-3.7-flash", NO_MONEY, empty), workingProvider("deepseek-chat", funded)];
    await collect(providers);
    await collect(providers);
    expect(empty.calls).toBe(1);
    expect(funded.calls).toBe(2);
  });

  test("throws the credits error when every provider is empty", async () => {
    const a = { calls: 0 };
    const b = { calls: 0 };
    await expect(
      collect([failingProvider("gemini-3.7-flash", NO_MONEY, a), failingProvider("deepseek-chat", NO_MONEY, b)]),
    ).rejects.toThrow("Insufficient Balance");
    expect(a.calls).toBe(1);
    expect(b.calls).toBe(1);
  });

  test("a rate limit is retried on the same provider and recovers", async () => {
    const counter = { calls: 0 };
    const flaky: Provider = {
      model: "gemini-3.7-flash",
      async *stream() {
        counter.calls += 1;
        if (counter.calls < 3) throw new Error(RATE_LIMITED);
        yield { type: "text_delta" as const, delta: "ok" };
        yield { type: "stop" as const, reason: "end_turn" as const };
      },
    };
    const { turn } = await collect([flaky]);
    expect(turn.text).toBe("ok");
    expect(counter.calls).toBe(3);
    expect(providerCooldowns.isUnavailable("gemini")).toBe(false);
  });

  test("still tries a cooling provider when it is the only one left", async () => {
    providerCooldowns.markUnavailable("gemini", "credits");
    const counter = { calls: 0 };
    const { turn } = await collect([workingProvider("gemini-3.7-flash", counter)]);
    expect(turn.text).toBe("ok");
  });
});
