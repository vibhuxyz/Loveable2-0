import { describe, expect, it } from "bun:test";
import { canonicalizeDeclaration, createWriteFence, resourcesOverlap } from "../src";

describe("feature resources", () => {
  it("canonicalises feature declarations as their own kind", () => {
    expect(canonicalizeDeclaration("feature:auth")).toEqual({ kind: "feature", value: "auth" });
  });

  it("overlaps only the same feature", () => {
    const auth = canonicalizeDeclaration("feature:auth");
    expect(resourcesOverlap(auth, canonicalizeDeclaration("feature:auth"))).toBe(true);
    expect(resourcesOverlap(auth, canonicalizeDeclaration("feature:todo"))).toBe(false);
    expect(resourcesOverlap(auth, canonicalizeDeclaration("src/auth/**"))).toBe(false);
  });

  it("never lets a feature gate into the write fence", () => {
    expect(createWriteFence(["feature:auth", "src/auth/**"]).ownedPrefixes).toEqual(["src/auth"]);
  });
});
