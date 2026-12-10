import { describe, expect, it } from "bun:test";
import { isLiveE2BEnabled } from "../src";

describe("isLiveE2BEnabled", () => {
  it("runs live E2B tests only when explicitly asked, and refuses to ask without a key", () => {
    expect(isLiveE2BEnabled({ E2B_API_KEY: "key" })).toBe(false);
    expect(isLiveE2BEnabled({ E2B_API_KEY: "key", RUN_LIVE_E2B: "true" })).toBe(false);
    expect(isLiveE2BEnabled({ E2B_API_KEY: "key", RUN_LIVE_E2B: "1" })).toBe(true);
    expect(() => isLiveE2BEnabled({ RUN_LIVE_E2B: "1" })).toThrow("needs E2B_API_KEY");
  });
});
