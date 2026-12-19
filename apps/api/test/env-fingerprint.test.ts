import { describe, expect, it } from "bun:test";
import { envFingerprint } from "../src/workspace/env-fingerprint";

describe("envFingerprint", () => {
  it("does not depend on key order", () => {
    expect(envFingerprint({ A: "1", B: "2" })).toBe(envFingerprint({ B: "2", A: "1" }));
  });

  it("changes when the database URI appears after the server started", () => {
    expect(envFingerprint({})).not.toBe(envFingerprint({ MONGODB_URI: "mongodb://localhost/app" }));
  });

  it("changes when a value changes", () => {
    expect(envFingerprint({ MONGODB_URI: "a" })).not.toBe(envFingerprint({ MONGODB_URI: "b" }));
  });
});
