import { describe, expect, test } from "bun:test";
import { FakeProvider } from "../src/providers/fake";
import { createMeteredProvider, type MeteredUsage } from "../src/providers/metered";
import { costCredits } from "../src/providers/pricing";
import type { Provider, ProviderChunk } from "../src/providers/types";

const MODEL = "gpt-5.4-mini";
const USAGE = { inputTokens: 1_000, outputTokens: 500, cachedInputTokens: 200 };

function recordingMeter() {
  const charges: MeteredUsage[] = [];
  return { charges, meter: { charge: async (usage: MeteredUsage) => void charges.push(usage) } };
}

async function drain(provider: Provider, signal = new AbortController().signal): Promise<ProviderChunk[]> {
  const chunks: ProviderChunk[] = [];
  for await (const chunk of provider.stream([], [], { signal })) chunks.push(chunk);
  return chunks;
}

describe("createMeteredProvider", () => {
  test("charges once per reported usage, priced for the model", async () => {
    const { charges, meter } = recordingMeter();
    const provider = createMeteredProvider(new FakeProvider([{ kind: "text", text: "hi", usage: USAGE }], MODEL), meter);
    await drain(provider);
    expect(charges).toEqual([{ model: MODEL, ...USAGE, costCredits: costCredits(MODEL, USAGE) }]);
  });

  test("passes every chunk through unchanged", async () => {
    const { meter } = recordingMeter();
    const inner = new FakeProvider([{ kind: "text", text: "hi", usage: USAGE }], MODEL);
    const chunks = await drain(createMeteredProvider(inner, meter));
    expect(chunks.map((chunk) => chunk.type)).toEqual(["text_delta", "stop", "usage"]);
  });

  test("a stream with no usage report charges nothing", async () => {
    const { charges, meter } = recordingMeter();
    await drain(createMeteredProvider(new FakeProvider([{ kind: "text", text: "hi" }], MODEL), meter));
    expect(charges).toEqual([]);
  });

  test("an aborted stream is not charged", async () => {
    const { charges, meter } = recordingMeter();
    const controller = new AbortController();
    const aborting: Provider = {
      model: MODEL,
      async *stream(_messages, _tools, opts) {
        yield { type: "text_delta", delta: "partial" };
        controller.abort();
        if (opts.signal.aborted) throw new Error("aborted");
        yield { type: "usage", ...USAGE };
      },
    };
    await expect(drain(createMeteredProvider(aborting, meter), controller.signal)).rejects.toThrow("aborted");
    expect(charges).toEqual([]);
  });

  test("a failing meter surfaces instead of hiding the charge", async () => {
    const provider = createMeteredProvider(new FakeProvider([{ kind: "text", text: "hi", usage: USAGE }], MODEL), {
      charge: async () => {
        throw new Error("ledger unavailable");
      },
    });
    await expect(drain(provider)).rejects.toThrow("ledger unavailable");
  });
});
