import { describe, expect, test } from "bun:test";
import { cachedPromptTokens } from "../src/providers/cached-prompt-tokens";
import { costCredits } from "../src/providers/pricing";

const MILLION = 1_000_000;

describe("cached input pricing", () => {
  test("deepseek-flash bills cache hits at the documented cache price", () => {
    const allMiss = costCredits("deepseek-flash", { inputTokens: MILLION, outputTokens: 0 });
    const allHit = costCredits("deepseek-flash", { inputTokens: MILLION, outputTokens: 0, cachedInputTokens: MILLION });
    expect(allMiss).toBe(300_000);
    expect(allHit).toBe(6_000);
  });

  test("a mixed turn splits hits and misses", () => {
    const cost = costCredits("deepseek-flash", { inputTokens: MILLION, outputTokens: MILLION, cachedInputTokens: 900_000 });
    expect(cost).toBe(1_235_400);
  });

  test("a model with no published cache price still bills cached tokens at full input price", () => {
    const withCache = costCredits("gpt-5.4-mini", { inputTokens: MILLION, outputTokens: 0, cachedInputTokens: MILLION });
    expect(withCache).toBe(250_000);
  });

  test("a cached count larger than the input, or negative, cannot lower the bill below the real input", () => {
    expect(costCredits("deepseek-flash", { inputTokens: 1000, outputTokens: 0, cachedInputTokens: 5000 })).toBe(6);
    expect(costCredits("deepseek-flash", { inputTokens: 1000, outputTokens: 0, cachedInputTokens: -5 })).toBe(300);
  });
});

describe("cachedPromptTokens", () => {
  test("reads DeepSeek's prompt_cache_hit_tokens first", () => {
    expect(cachedPromptTokens({ prompt_tokens: 100, prompt_cache_hit_tokens: 80, prompt_tokens_details: { cached_tokens: 10 } })).toBe(80);
  });

  test("falls back to the OpenAI-style cached_tokens", () => {
    expect(cachedPromptTokens({ prompt_tokens: 100, prompt_tokens_details: { cached_tokens: 64 } })).toBe(64);
  });

  test("is zero when absent or malformed", () => {
    expect(cachedPromptTokens({ prompt_tokens: 100 })).toBe(0);
    expect(cachedPromptTokens({ prompt_cache_hit_tokens: "lots" })).toBe(0);
    expect(cachedPromptTokens(null)).toBe(0);
  });
});
