import { describe, expect, it } from "bun:test";
import { STATE_TTL_MS, makeState, newNonce, parseOAuthClients, verifyState } from "../src/oauth";

const SECRET = "test-state-secret";
const NOW = 1_800_000_000_000;

function freshState() {
  const nonce = newNonce();
  return { nonce, state: makeState({ provider: "google", nonce, now: NOW, secret: SECRET }) };
}

describe("oauth state", () => {
  it("accepts a state signed for the same provider and browser", () => {
    const { nonce, state } = freshState();
    expect(verifyState({ state, provider: "google", cookieNonce: nonce, now: NOW + 1_000, secret: SECRET })).toBe(true);
  });

  it("rejects a state from another browser", () => {
    const { state } = freshState();
    expect(verifyState({ state, provider: "google", cookieNonce: newNonce(), now: NOW, secret: SECRET })).toBe(false);
    expect(verifyState({ state, provider: "google", cookieNonce: undefined, now: NOW, secret: SECRET })).toBe(false);
  });

  it("rejects a state replayed on another provider", () => {
    const { nonce, state } = freshState();
    expect(verifyState({ state, provider: "github", cookieNonce: nonce, now: NOW, secret: SECRET })).toBe(false);
  });

  it("rejects a tampered or foreign-signed state", () => {
    const { nonce, state } = freshState();
    const tampered = state.replace(`.${NOW}.`, `.${NOW + 1}.`);
    expect(verifyState({ state: tampered, provider: "google", cookieNonce: nonce, now: NOW, secret: SECRET })).toBe(false);
    expect(verifyState({ state, provider: "google", cookieNonce: nonce, now: NOW, secret: "other" })).toBe(false);
  });

  it("rejects an expired state", () => {
    const { nonce, state } = freshState();
    expect(verifyState({ state, provider: "google", cookieNonce: nonce, now: NOW + STATE_TTL_MS + 1, secret: SECRET })).toBe(false);
  });
});

describe("oauth client config", () => {
  it("enables only providers with both values", () => {
    const clients = parseOAuthClients({ GITHUB_OAUTH_CLIENT_ID: "id", GITHUB_OAUTH_CLIENT_SECRET: "secret" });
    expect([...clients.keys()]).toEqual(["github"]);
  });

  it("treats empty values as unset", () => {
    expect(parseOAuthClients({ GOOGLE_OAUTH_CLIENT_ID: "", GOOGLE_OAUTH_CLIENT_SECRET: "" }).size).toBe(0);
  });

  it("crashes on half-configured providers", () => {
    expect(() => parseOAuthClients({ GOOGLE_OAUTH_CLIENT_ID: "id" })).toThrow("GOOGLE_OAUTH_CLIENT_SECRET");
  });
});
