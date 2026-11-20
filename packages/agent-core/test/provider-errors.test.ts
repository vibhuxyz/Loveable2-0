import { describe, expect, it } from "bun:test";
import {
  classifyProviderFailure,
  isProviderCreditsDepleted,
  isProviderSwitchFailure,
  isRetryableProviderFailure,
} from "../src/providers/provider-errors";

describe("isProviderCreditsDepleted", () => {
  it("does not treat a Gemini per-minute RESOURCE_EXHAUSTED 429 as out of money", () => {
    const message =
      'OpenAI request failed: 429 [{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","message":"Rate limit hit, retry in 12s"}}]';
    expect(isProviderCreditsDepleted(message)).toBe(false);
    expect(classifyProviderFailure(message)).toBe("transient");
  });

  it("recognizes Gemini's depleted prepayment credits on a 429", () => {
    const message =
      'OpenAI request failed: 429 [{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","message":"Your prepayment credits are depleted."}}]';
    expect(isProviderCreditsDepleted(message)).toBe(true);
    expect(classifyProviderFailure(message)).toBe("credits");
  });

  it("treats a quota message with a retry hint as a rate limit", () => {
    const message =
      'OpenAI request failed: 429 {"error":{"message":"You exceeded your current quota","details":[{"retryDelay":"30s"}]}}';
    expect(isProviderCreditsDepleted(message)).toBe(false);
  });

  it("matches the HTTP status, not a 402 inside other text", () => {
    expect(isProviderCreditsDepleted("OpenAI request failed: 500 charged $0.402 for the call")).toBe(false);
    expect(isProviderCreditsDepleted("OpenAI request failed: 402 {}")).toBe(true);
  });

  it("recognizes OpenAI's insufficient_quota wording on a 429", () => {
    expect(
      isProviderCreditsDepleted(
        'OpenAI request failed: 429 {"error":{"message":"You exceeded your current quota, please check your plan and billing details.","type":"insufficient_quota"}}',
      ),
    ).toBe(true);
  });

  it("recognizes DeepSeek's insufficient balance wording on a 402", () => {
    expect(
      isProviderCreditsDepleted(
        'OpenAI request failed: 402 {"error":{"message":"Insufficient Balance"}}',
      ),
    ).toBe(true);
  });

  it("recognizes Anthropic's low credit balance wording", () => {
    expect(
      isProviderCreditsDepleted(
        'OpenAI request failed: 400 {"error":{"message":"Your credit balance is too low to access the Anthropic API."}}',
      ),
    ).toBe(true);
  });

  it("does not flag an unrelated provider error", () => {
    expect(isProviderCreditsDepleted("OpenAI request failed: 500 internal error")).toBe(false);
  });
});

describe("classifyProviderFailure", () => {
  it("treats rate limits and 5xx as retryable", () => {
    expect(classifyProviderFailure("OpenAI request failed: 429 rate limit")).toBe("transient");
    expect(classifyProviderFailure("OpenAI request failed: 503 unavailable")).toBe("transient");
    expect(isRetryableProviderFailure("transient")).toBe(true);
  });

  it("treats billing, auth, and invalid output as non-retryable", () => {
    expect(classifyProviderFailure("OpenAI request failed: 402 Insufficient Balance")).toBe("credits");
    expect(classifyProviderFailure("OpenAI request failed: 401 invalid api key")).toBe("auth");
    expect(classifyProviderFailure("output_unparseable")).toBe("invalid");
    expect(isRetryableProviderFailure("credits")).toBe(false);
    expect(isRetryableProviderFailure("auth")).toBe(false);
    expect(isRetryableProviderFailure("invalid")).toBe(false);
  });

  it("sends credits and auth failures to the next provider, not back to the same one", () => {
    expect(isProviderSwitchFailure("credits")).toBe(true);
    expect(isProviderSwitchFailure("auth")).toBe(true);
    expect(isProviderSwitchFailure("transient")).toBe(false);
    expect(isProviderSwitchFailure("invalid")).toBe(false);
  });

  it("does not retry a generic explosion as if it were a planning failure", () => {
    expect(classifyProviderFailure("provider exploded")).toBe("unknown");
    expect(isRetryableProviderFailure("unknown")).toBe(false);
  });
});
