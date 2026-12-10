import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { AVAILABLE_MODELS } from "@repo/contracts";
import { modelForTier } from "../src/model-router";
import { listAvailableModels } from "../src/providers/list-models";
import { OpenAiProvider, providerFor, supportsVision } from "../src/providers/openai";
import { priceFor } from "../src/providers/pricing";
import type { ProviderChunk } from "../src/providers/types";

const SONNET = "openrouter/anthropic/claude-sonnet-5.5";
const OPEN_CODER = "openrouter/deepseek/deepseek-v4-pro";
const CURATED_IDS = AVAILABLE_MODELS.map((model) => model.id)
  .filter((id) => id.startsWith("openrouter/"))
  .sort();

const OPENROUTER_STREAM_END = [
  'data: {"choices":[{"index":0,"delta":{"content":"hi","role":"assistant"},"finish_reason":null}]}',
  'data: {"choices":[{"index":0,"delta":{"content":"","role":"assistant"},"finish_reason":"stop"}]}',
  'data: {"choices":[{"index":0,"delta":{"content":"","role":"assistant"},"finish_reason":"stop"}],"usage":{"prompt_tokens":12,"completion_tokens":3}}',
  "data: [DONE]",
  "",
].join("\n");

async function collect(stream: AsyncIterable<ProviderChunk>): Promise<ProviderChunk[]> {
  const chunks: ProviderChunk[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  return chunks;
}

describe("OpenRouter routing", () => {
  it("routes openrouter-prefixed ids to openrouter whatever the vendor", () => {
    expect(providerFor(SONNET)).toBe("openrouter");
    expect(providerFor(OPEN_CODER)).toBe("openrouter");
    expect(providerFor("openrouter/qwen/qwen3-coder")).toBe("openrouter");
  });

  it("leaves Groq's slash-style ids on Groq", () => {
    expect(providerFor("openai/gpt-oss-120b")).toBe("groq");
    expect(providerFor("qwen/qwen3.6-27b")).toBe("groq");
  });

  it("reports vision only for vendors whose models read images", () => {
    expect(supportsVision("openrouter/anthropic/claude-haiku-5.5")).toBe(true);
    expect(supportsVision("openrouter/google/gemini-3.7-flash")).toBe(true);
    expect(supportsVision(OPEN_CODER)).toBe(false);
  });
});

describe("OpenRouter transport", () => {
  afterEach(() => {
    spyOn(globalThis, "fetch").mockRestore();
  });

  it("sends the bare slug to OpenRouter with the OpenRouter key", async () => {
    const fetchSpy = spyOn(globalThis, "fetch").mockResolvedValue(new Response(OPENROUTER_STREAM_END));
    const provider = new OpenAiProvider({ model: SONNET, apiKey: "or-test" });
    await collect(provider.stream([], [], { signal: new AbortController().signal }));

    const [url, init] = fetchSpy.mock.calls[0] ?? [];
    const body = JSON.parse(String(init?.body)) as { model: string };
    const headers = init?.headers as Record<string, string>;
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(body.model).toBe("anthropic/claude-sonnet-5.5");
    expect(headers.Authorization).toBe("Bearer or-test");
  });

  it("emits one stop and keeps usage when the usage chunk repeats finish_reason", async () => {
    spyOn(globalThis, "fetch").mockResolvedValue(new Response(OPENROUTER_STREAM_END));
    const provider = new OpenAiProvider({ model: SONNET, apiKey: "or-test" });
    const chunks = await collect(provider.stream([], [], { signal: new AbortController().signal }));

    expect(chunks.filter((chunk) => chunk.type === "stop")).toHaveLength(1);
    expect(chunks.find((chunk) => chunk.type === "usage")).toMatchObject({ inputTokens: 12, outputTokens: 3 });
  });

  it("names the missing key when OPENROUTER_API_KEY is unset", () => {
    const saved = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    expect(() => new OpenAiProvider({ model: SONNET })).toThrow("OPENROUTER_API_KEY");
    if (saved !== undefined) process.env.OPENROUTER_API_KEY = saved;
  });
});

describe("OpenRouter listing and pricing", () => {
  it("shows the curated OpenRouter models without fetching OpenRouter's full list", async () => {
    const calledUrls: string[] = [];
    const models = await listAvailableModels({
      env: { OPENROUTER_API_KEY: "or-test" },
      fetch: async (input) => {
        calledUrls.push(String(input));
        return new Response("{}");
      },
    });
    expect(calledUrls).toEqual([]);
    expect(models.map((model) => model.id).sort()).toEqual(CURATED_IDS);
  });

  it("prices every curated OpenRouter model explicitly", () => {
    const ceiling = priceFor("openrouter/some-lab/unlisted-model");
    for (const id of CURATED_IDS) expect(priceFor(id)).not.toEqual(ceiling);
  });

  it("bills configured ids at their listed price", () => {
    expect(priceFor(SONNET)).toEqual({ in: 2, out: 10, cachedIn: 0.1 });
  });

  it("bills an unpriced OpenRouter id at a ceiling, never as free", () => {
    const price = priceFor("openrouter/some-lab/unlisted-model");
    expect(price.in).toBeGreaterThanOrEqual(priceFor(SONNET).in);
    expect(price.out).toBeGreaterThanOrEqual(priceFor(SONNET).out);
  });
});

describe("Auto with an OpenRouter key", () => {
  const withOpenRouter = { OPENROUTER_API_KEY: "or-test", GEMINI_API_KEY: "gem-test" };

  it("prefers the token-efficient OpenRouter models in each tier", () => {
    expect(modelForTier("efficient", "MAX", withOpenRouter)).toBe("openrouter/minimax/minimax-m3.1-flash");
    expect(modelForTier("standard", "MAX", withOpenRouter)).toBe("openrouter/particle-ai/particle-1");
  });

  it("keeps free plans on efficient models", () => {
    expect(modelForTier("standard", "FREE", withOpenRouter)).toBe("openrouter/minimax/minimax-m3.1-flash");
  });

  it("changes nothing when no OpenRouter key is set", () => {
    expect(modelForTier("efficient", "MAX", { GEMINI_API_KEY: "gem-test" })).toBe("gemini-3.7-flash");
    expect(modelForTier("standard", "MAX", { GEMINI_API_KEY: "gem-test" })).toBe("gemini-3.1-pro-preview");
  });
});
