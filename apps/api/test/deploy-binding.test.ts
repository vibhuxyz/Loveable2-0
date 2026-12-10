import { describe, expect, it } from "bun:test";
import { checkRuntimeKeys } from "../src/deploy";
import { bindVerified } from "../src/deploy/binding";

const IDENTITY = { treeHash: "tree-a", lockfileSha256: "l", buildIdSha256: "b", runtimeConfigSha256: "r" };
const SHA = "0123456789abcdef";

describe("bindVerified", () => {
  it("binds only a parsed identity whose tree matches a commit still on main", () => {
    expect(bindVerified(SHA, IDENTITY, { treeHash: "tree-a", isOnMain: true })).toEqual({ ok: true, identity: IDENTITY });
    const cases = [
      [null, { treeHash: "tree-a", isOnMain: true }, "missing-identity"],
      [{ treeHash: "tree-a" }, { treeHash: "tree-a", isOnMain: true }, "missing-identity"],
      [IDENTITY, { treeHash: null, isOnMain: false }, "commit-missing"],
      [IDENTITY, { treeHash: "tree-b", isOnMain: true }, "tree-mismatch"],
      [IDENTITY, { treeHash: "tree-a", isOnMain: false }, "not-on-main"],
    ] as const;
    for (const [identity, facts, reason] of cases) expect(bindVerified(SHA, identity, facts)).toMatchObject({ ok: false, reason });
  });
});

describe("checkRuntimeKeys", () => {
  it("reports missing production keys, ignores dev-only keys, and is unknown for older identities", () => {
    expect(checkRuntimeKeys(IDENTITY, new Set())).toEqual({ kind: "unknown" });
    const keyed = { ...IDENTITY, runtimeConfigKeys: ["API_URL", "NODE_ENV", "STRIPE_KEY"] };
    expect(checkRuntimeKeys(keyed, new Set(["API_URL"]))).toEqual({ kind: "missing", keys: ["STRIPE_KEY"] });
    expect(checkRuntimeKeys(keyed, new Set(["API_URL", "STRIPE_KEY"]))).toEqual({ kind: "complete" });
  });
});
